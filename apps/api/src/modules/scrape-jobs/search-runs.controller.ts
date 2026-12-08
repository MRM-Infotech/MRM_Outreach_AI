import { BadRequestException, Body, Controller, Get, Post } from '@nestjs/common';
import { LeadStatus, Prisma, UserRole } from '@prisma/client';
import { z } from 'zod';
import * as crypto from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { runPlacesGridDiscovery } from '../../adapters/placesSearch.adapter';
import { runRealWebsiteAudit } from '../website-audit/real-auditor.util';
import { normalizeBusinessName, normalizeDomain } from '../leads/utils/csv-parser.util';

const createSearchRunSchema = z.object({
  area: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(120),
  keyword: z.string().trim().max(120).optional(),
  targetUrls: z.array(z.string().url()).max(25).optional(),
  excludeFunctionalWebsites: z.boolean().optional().default(true),
});

@Controller('search')
export class SearchRunsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Get('runs')
  async listRuns(@CurrentOrg() orgId: string) {
    const jobs = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.scrapeJob.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    );

    const runs = jobs.map((job) => {
      const meta = (job.resultData ?? {}) as Record<string, any>;
      return {
        id: job.id,
        area: meta.area ?? job.targetUrl,
        category: meta.category ?? 'Business',
        keyword: meta.keyword ?? null,
        excludeFunctionalWebsites: Boolean(meta.excludeFunctionalWebsites ?? true),
        status: job.status === 'PROCESSING' ? 'RUNNING' : job.status === 'PENDING' ? 'QUEUED' : job.status,
        progressPct: job.status === 'COMPLETED' ? 100 : job.status === 'FAILED' ? 100 : 40,
        gridCellsTotal: meta.gridCellsTotal ?? 5,
        gridCellsCompleted: job.status === 'COMPLETED' ? (meta.gridCellsTotal ?? 5) : 1,
        foundCount: job.foundCount,
        createdCount: job.createdCount,
        skippedCount: job.skippedCount,
        createdAt: job.createdAt.toISOString(),
      };
    });

    return { runs };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('runs')
  async createRun(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(createSearchRunSchema)) dto: z.infer<typeof createSearchRunSchema>,
  ) {
    const orgId = auth.organizationId;
    const idempotencyKey = `srch_${crypto.randomBytes(10).toString('hex')}`;

    const job = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.scrapeJob.create({
        data: {
          organizationId: orgId,
          idempotencyKey,
          targetUrl: `${dto.category} in ${dto.area}`,
          targetUrls: dto.targetUrls ?? [],
          status: 'PROCESSING',
          startedAt: new Date(),
          resultData: {
            area: dto.area,
            category: dto.category,
            keyword: dto.keyword ?? null,
            excludeFunctionalWebsites: dto.excludeFunctionalWebsites,
            gridCellsTotal: 5,
          } as Prisma.InputJsonValue,
        },
      }),
    );

    let foundCount = 0;
    let createdCount = 0;
    let skippedCount = 0;
    let mode = 'direct_audit';

    try {
      if (process.env.GOOGLE_PLACES_API_KEY?.trim()) {
        mode = 'google_places';
        const discovery = await runPlacesGridDiscovery({
          prisma: this.prisma,
          workspaceId: orgId,
          userId: auth.userId,
          location: dto.area,
          category: dto.category,
          noWebsiteOnly: dto.excludeFunctionalWebsites,
          maxResults: 40,
        });
        foundCount = discovery.rawFound;
        createdCount = discovery.leadsCreated;
        skippedCount = discovery.duplicatesMerged + discovery.filteredOut;
      } else if (dto.targetUrls && dto.targetUrls.length > 0) {
        for (const targetUrl of dto.targetUrls) {
          foundCount++;
          const audit = await runRealWebsiteAudit(targetUrl);
          if (dto.excludeFunctionalWebsites && audit.websiteClass === 'FUNCTIONAL') {
            skippedCount++;
            continue;
          }
          const domain = normalizeDomain(audit.url);
          const firstEmail = audit.extractedEmails[0] ?? null;

          await this.prisma.withWorkspace(orgId, async (tx) => {
            const exists = domain
              ? await tx.lead.findFirst({ where: { organizationId: orgId, normalizedDomain: domain, deletedAt: null } })
              : null;
            if (exists) {
              skippedCount++;
              return;
            }
            const name = domain ? domain.split('.')[0].toUpperCase() : targetUrl;
            await tx.lead.create({
              data: {
                organizationId: orgId,
                createdById: auth.userId,
                businessName: name,
                normalizedBusinessName: normalizeBusinessName(name),
                businessCategory: dto.category,
                city: dto.area,
                location: dto.area,
                website: audit.url,
                normalizedDomain: domain,
                businessEmail: firstEmail,
                normalizedEmail: firstEmail,
                aiSummary: audit.summary,
                sourceName: 'AREA_SEARCH',
                sourceReference: job.id,
                status: LeadStatus.NEW,
              },
            });
            createdCount++;
          });
        }
      } else {
        mode = 'workspace_index';
        const matched = await this.prisma.withWorkspace(orgId, (tx) =>
          tx.lead.findMany({
            where: {
              organizationId: orgId,
              deletedAt: null,
              OR: [
                { city: { contains: dto.area, mode: 'insensitive' } },
                { location: { contains: dto.area, mode: 'insensitive' } },
                { businessCategory: { contains: dto.category, mode: 'insensitive' } },
              ],
            },
            take: 50,
          }),
        );
        foundCount = matched.length;
        skippedCount = matched.length;
      }

      const completed = await this.prisma.withWorkspace(orgId, (tx) =>
        tx.scrapeJob.update({
          where: { id: job.id },
          data: {
            status: 'COMPLETED',
            foundCount,
            createdCount,
            skippedCount,
            completedAt: new Date(),
            resultData: {
              area: dto.area,
              category: dto.category,
              keyword: dto.keyword ?? null,
              excludeFunctionalWebsites: dto.excludeFunctionalWebsites,
              gridCellsTotal: 5,
              providerMode: mode,
            } as Prisma.InputJsonValue,
          },
        }),
      );

      await this.auditLogs.record({
        organizationId: orgId,
        userId: auth.userId,
        action: 'AREA_SEARCH_COMPLETED',
        entityType: 'ScrapeJob',
        entityId: completed.id,
        metadata: { area: dto.area, category: dto.category, mode, foundCount, createdCount },
      });

      return {
        run: {
          id: completed.id,
          area: dto.area,
          category: dto.category,
          keyword: dto.keyword ?? null,
          excludeFunctionalWebsites: dto.excludeFunctionalWebsites,
          status: 'COMPLETED',
          progressPct: 100,
          gridCellsTotal: 5,
          gridCellsCompleted: 5,
          foundCount,
          createdCount,
          skippedCount,
          createdAt: completed.createdAt.toISOString(),
        },
      };
    } catch (err: any) {
      await this.prisma.withWorkspace(orgId, (tx) =>
        tx.scrapeJob.update({
          where: { id: job.id },
          data: { status: 'FAILED', errorMessage: err?.message?.slice(0, 250) ?? 'Search failed', completedAt: new Date() },
        }),
      );
      throw new BadRequestException(err?.message ?? 'Area search failed');
    }
  }
}
