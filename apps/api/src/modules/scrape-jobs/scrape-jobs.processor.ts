import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import axios from 'axios';
import * as crypto from 'crypto';
import IORedis from 'ioredis';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUE_NAMES, QueueService } from '../../common/queues/queue.service';
import { getWorkerHeaders, getWorkerUrl } from '../../common/utils/worker-client.util';
import {
  normalizeBusinessName,
  normalizeDomain,
} from '../leads/utils/csv-parser.util';
import { ScraperService } from '../scraper/scraper.service';
import { LeadValidatorUtil } from '../scraper/utils/lead-validator.util';

interface ScrapeJobPayload {
  organizationId: string;
  scrapeJobId: string;
  targetUrls: string[];
  enqueueEnrichment?: boolean;
}

interface EnrichmentJobPayload {
  organizationId: string;
  leadId: string;
}

interface WorkerScrapeItem {
  url: string;
  status: string;
  page_title?: string;
  emails?: string[];
  snippet?: string;
}

@Injectable()
export class ScrapeJobsProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ScrapeJobsProcessor.name);
  private scrapeWorker: Worker<ScrapeJobPayload> | null = null;
  private enrichmentWorker: Worker<EnrichmentJobPayload> | null = null;
  private scrapeConn: IORedis | null = null;
  private enrichConn: IORedis | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly scraperService: ScraperService,
  ) {}

  onModuleInit() {
    if (process.env.VERCEL === '1' || process.env.DISABLE_BULLMQ_WORKERS === 'true') {
      return;
    }

    this.scrapeConn = this.queueService.createRedisConnection();
    this.enrichConn = this.queueService.createRedisConnection();

    this.scrapeWorker = new Worker<ScrapeJobPayload>(
      QUEUE_NAMES.SCRAPE_JOBS,
      async (job) => this.handleScrapeJob(job),
      {
        connection: this.scrapeConn as any,
        concurrency: 3,
      },
    );
    this.scrapeWorker.on('error', (err) => {
      this.logger.warn(`Scrape worker error: ${err?.message || 'unknown'}`);
    });

    this.enrichmentWorker = new Worker<EnrichmentJobPayload>(
      QUEUE_NAMES.LEAD_ENRICHMENT,
      async (job) => this.handleEnrichmentJob(job),
      {
        connection: this.enrichConn as any,
        concurrency: 2,
      },
    );
    this.enrichmentWorker.on('error', (err) => {
      this.logger.warn(`Enrichment worker error: ${err?.message || 'unknown'}`);
    });
  }

  async onModuleDestroy() {
    await this.scrapeWorker?.close().catch(() => undefined);
    await this.enrichmentWorker?.close().catch(() => undefined);
    await this.scrapeConn?.quit().catch(() => undefined);
    await this.enrichConn?.quit().catch(() => undefined);
  }

  async handleScrapeJob(job: Job<ScrapeJobPayload>) {
    const { organizationId, scrapeJobId, targetUrls, enqueueEnrichment } = job.data;

    await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.scrapeJob.updateMany({
        where: { id: scrapeJobId, organizationId },
        data: {
          status: 'PROCESSING',
          attempts: { increment: 1 },
          startedAt: new Date(),
        },
      }),
    );

    try {
      const response = await axios.post<{
        scrape_job_id: string;
        processed: number;
        results: WorkerScrapeItem[];
      }>(
        `${getWorkerUrl()}/internal/scrape`,
        {
          workspace_id: organizationId,
          scrape_job_id: scrapeJobId,
          target_urls: targetUrls,
        },
        {
          timeout: 30000,
          headers: getWorkerHeaders(),
        },
      );

      const items = response.data?.results || [];
      let foundCount = 0;
      let createdCount = 0;
      let skippedCount = 0;
      const createdLeadIds: string[] = [];

      // Pre-validate scraped items outside the DB transaction (DNS MX + HTTP/HTML gate)
      const validatedItems: Array<{
        url: string;
        domain: string | null;
        derivedBusinessName: string;
        normalizedName: string;
        snippet?: string;
        validEmails: string[];
      }> = [];

      for (const item of items) {
        if (item.status !== 'ok') continue;
        const cleanUrl = LeadValidatorUtil.normalizeWebsite(item.url);
        if (!cleanUrl) {
          skippedCount++;
          continue;
        }
        const domain = normalizeDomain(cleanUrl);
        const derivedBusinessName = (item.page_title?.trim() || domain || cleanUrl).trim();
        if (!LeadValidatorUtil.isValidBusinessName(derivedBusinessName)) {
          skippedCount++;
          continue;
        }

        const rawEmails = Array.isArray(item.emails) ? item.emails : [];
        let validEmails = await this.scraperService.filterValidEmails(rawEmails);
        if (validEmails.length === 0) {
          const scraped = await this.scraperService.scrapeWebsiteForLead(
            derivedBusinessName,
            cleanUrl,
          );
          if (scraped?.email) {
            validEmails = [scraped.email];
          }
        }

        validatedItems.push({
          url: cleanUrl,
          domain,
          derivedBusinessName,
          normalizedName: normalizeBusinessName(derivedBusinessName),
          snippet: item.snippet,
          validEmails,
        });
      }

      await this.prisma.withWorkspace(organizationId, async (tx) => {
        for (const item of validatedItems) {
          const { url, domain, derivedBusinessName, normalizedName, validEmails } = item;

          if (validEmails.length === 0) {
            foundCount++;
            const existingByDomain = domain
              ? await tx.lead.findFirst({
                  where: {
                    organizationId,
                    normalizedDomain: domain,
                    deletedAt: null,
                  },
                })
              : null;

            if (existingByDomain) {
              skippedCount++;
              continue;
            }

            const created = await tx.lead.create({
              data: {
                organizationId,
                businessName: derivedBusinessName.slice(0, 200),
                normalizedBusinessName: normalizedName,
                website: url,
                normalizedDomain: domain,
                aiSummary: item.snippet?.slice(0, 1500) || null,
                sourceName: 'WEB_SCRAPE',
                sourceUrl: url,
                sourceReference: scrapeJobId,
                status: 'NEW',
              },
            });
            createdCount++;
            createdLeadIds.push(created.id);
            continue;
          }

          for (const cleanEmail of validEmails) {
            foundCount++;
            const existing = await tx.lead.findFirst({
              where: {
                organizationId,
                normalizedEmail: cleanEmail,
                deletedAt: null,
              },
            });

            if (existing) {
              skippedCount++;
              continue;
            }

            const created = await tx.lead.create({
              data: {
                organizationId,
                businessName: derivedBusinessName.slice(0, 200),
                normalizedBusinessName: normalizedName,
                website: url,
                normalizedDomain: domain || normalizeDomain(undefined, cleanEmail),
                businessEmail: cleanEmail,
                normalizedEmail: cleanEmail,
                aiSummary: item.snippet?.slice(0, 1500) || null,
                sourceName: 'WEB_SCRAPE',
                sourceUrl: url,
                sourceReference: scrapeJobId,
                status: 'NEW',
              },
            });
            createdCount++;
            createdLeadIds.push(created.id);
          }
        }

        await tx.scrapeJob.updateMany({
          where: { id: scrapeJobId, organizationId },
          data: {
            status: 'COMPLETED',
            foundCount,
            createdCount,
            skippedCount,
            completedAt: new Date(),
            resultData: {
              processed: items.length,
              foundCount,
              createdCount,
              skippedCount,
            },
          },
        });
      });

      if (enqueueEnrichment && createdLeadIds.length > 0) {
        for (const leadId of createdLeadIds) {
          await this.queueService.enqueueEnrichmentJob({
            organizationId,
            leadId,
          });
        }
      }
    } catch (err: any) {
      const safeMsg = err?.name ? `Scrape failed (${err.name})` : 'Scrape failed';
      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.scrapeJob.updateMany({
          where: { id: scrapeJobId, organizationId },
          data: {
            status: 'FAILED',
            errorMessage: safeMsg,
            completedAt: new Date(),
          },
        }),
      );
      throw err;
    }
  }

  async handleEnrichmentJob(job: Job<EnrichmentJobPayload>) {
    const { organizationId, leadId } = job.data;

    const lead = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findFirst({
        where: { id: leadId, organizationId, deletedAt: null },
      }),
    );

    if (!lead) return;

    const resp = await axios.post(
      `${getWorkerUrl()}/jobs/analyze`,
      {
        lead_id: lead.id,
        business_name: lead.businessName,
        business_category: lead.businessCategory || undefined,
        website_summary: lead.aiSummary || undefined,
      },
      {
        timeout: 15000,
        headers: getWorkerHeaders(),
      },
    );

    if (!resp.data) return;

    const inputHash = crypto
      .createHash('sha256')
      .update(`${lead.id}:${lead.aiSummary || ''}:${lead.businessName}`)
      .digest('hex');

    await this.prisma.withWorkspace(organizationId, async (tx) => {
      await tx.aiAnalysis.create({
        data: {
          organizationId,
          leadId: lead.id,
          status: 'COMPLETED',
          provider: 'gemini',
          model: 'gemini-2.0-flash',
          inputHash,
          businessSummary: resp.data.business_summary,
          identifiedProblems: resp.data.identified_problems,
          suggestedServices: resp.data.suggested_services,
          recommendedApproach: resp.data.recommended_approach,
          confidenceScore: resp.data.confidence_score ?? 0.85,
          inputTokens: resp.data.input_tokens ?? 0,
          outputTokens: resp.data.output_tokens ?? 0,
          estimatedCost: resp.data.estimated_cost ?? 0,
        },
      });

      await tx.lead.updateMany({
        where: { id: lead.id, organizationId },
        data: {
          aiSummary: resp.data.business_summary,
          lastAnalyzedAt: new Date(),
          status: 'ANALYZED',
        },
      });
    });
  }
}
