import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Controller, ForbiddenException, NotFoundException, Post, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Prisma } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import request from 'supertest';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { LeadsService } from '../src/modules/leads/leads.service';
import { ScrapeJobsService } from '../src/modules/scrape-jobs/scrape-jobs.service';
import { CampaignsService } from '../src/modules/campaigns/campaigns.service';
import { WebhooksService } from '../src/modules/webhooks/webhooks.service';
import { applyCoreSecurity } from '../src/common/security/core-security';

const TEST_JWT_SECRET = 'test-secret-with-at-least-32-characters-long-12345';

describe('MRM Outreach AI — Security Verification Suite', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64');
    process.env.CORS_ORIGINS = 'http://localhost:3000';
  });

  describe('1. Tenant Isolation (BOLA/IDOR + PostgreSQL RLS set_config)', () => {
    it('sets transaction-local app.current_workspace_id and blocks Tenant A from reading/updating/deleting Tenant B records', async () => {
      const executedSetConfigs: string[] = [];
      const tenantBLeadId = 'lead-tenant-b-1';
      const tenantBJobId = 'job-tenant-b-1';
      const tenantBCampaignId = 'camp-tenant-b-1';

      const mockTx = {
        $executeRaw: vi.fn(async (strings: TemplateStringsArray, ...values: any[]) => {
          executedSetConfigs.push(String(values[0] ?? ''));
          return 1;
        }),
        lead: {
          findFirst: vi.fn(async ({ where }: any) => {
            if (where.id === tenantBLeadId && where.organizationId === 'org-b') {
              return { id: tenantBLeadId, organizationId: 'org-b', businessName: 'B Corp' };
            }
            return null;
          }),
          update: vi.fn(),
        },
        scrapeJob: {
          findFirst: vi.fn(async ({ where }: any) => {
            if (where.id === tenantBJobId && where.organizationId === 'org-b') {
              return { id: tenantBJobId, organizationId: 'org-b' };
            }
            return null;
          }),
        },
        campaign: {
          findFirst: vi.fn(async ({ where }: any) => {
            if (where.id === tenantBCampaignId && where.organizationId === 'org-b') {
              return { id: tenantBCampaignId, organizationId: 'org-b' };
            }
            return null;
          }),
        },
      };

      const mockPrisma: any = {
        withWorkspace: vi.fn(async (orgId: string, fn: (tx: any) => Promise<any>) => {
          await mockTx.$executeRaw`SELECT set_config('app.current_workspace_id', ${orgId}, true)`;
          return fn(mockTx);
        }),
        lead: mockTx.lead,
      };

      const mockAuditLogs: any = { record: vi.fn(async () => undefined) };
      const mockQueueService: any = { enqueueScrapeJob: vi.fn(async () => undefined) };
      const mockSuppressions: any = { createUnsubscribeToken: vi.fn() };
      const mockSes: any = { isConfigured: () => false, sendEmail: vi.fn() };

      const leadsService = new LeadsService(mockPrisma, mockAuditLogs);
      const scrapeJobsService = new ScrapeJobsService(mockPrisma, mockQueueService, mockAuditLogs);
      const campaignsService = new CampaignsService(mockPrisma, mockAuditLogs, mockSuppressions, mockSes);

      // Tenant A attempts to update Tenant B's lead -> must fail with NotFoundException
      await expect(
        leadsService.update(tenantBLeadId, { businessName: 'Hijacked' }, 'org-a'),
      ).rejects.toThrow(NotFoundException);

      // Tenant A attempts to read Tenant B's scrape job -> must fail with NotFoundException
      await expect(scrapeJobsService.findOne(tenantBJobId, 'org-a')).rejects.toThrow(
        NotFoundException,
      );

      // Tenant A attempts to read Tenant B's campaign -> must fail with NotFoundException
      await expect(campaignsService.findOne(tenantBCampaignId, 'org-a')).rejects.toThrow(
        NotFoundException,
      );

      expect(executedSetConfigs).toEqual(['org-a', 'org-a', 'org-a']);
      expect(mockTx.lead.update).not.toHaveBeenCalled();
    });
  });

  describe('2. Pre-send Suppression Blocking & Unsubscribe Token Generation', () => {
    it('blocks suppressed/unsubscribed recipients before SES dispatch and marks EmailMessage as SUPPRESSED', async () => {
      const createdMessages: any[] = [];
      const updatedRecipients: any[] = [];
      const updatedLogs: any[] = [];

      const mockCampaign = {
        id: 'camp-1',
        organizationId: 'org-a',
        status: 'DRAFT',
        dailyLimit: 50,
        startedAt: null,
        smtpAccount: null,
        sendingAccountId: 'send-acc-1',
        sendingAccount: {
          id: 'send-acc-1',
          provider: 'SES',
          fromEmail: 'outreach@mrminfotech.com',
          fromName: 'MRM Team',
          replyToEmail: 'reply@mrminfotech.com',
        },
        recipients: [
          { id: 'rec-1', normalizedEmail: 'blocked@example.com' },
          { id: 'rec-2', normalizedEmail: 'allowed@example.com' },
        ],
        emailLogs: [
          {
            id: 'log-1',
            toEmail: 'blocked@example.com',
            subject: 'Hello',
            body: 'Body',
            trackingId: 'trk-1',
            status: 'PENDING',
            leadId: 'lead-1',
            lead: { businessName: 'Blocked Co', location: 'NYC', businessCategory: 'SaaS' },
          },
          {
            id: 'log-2',
            toEmail: 'allowed@example.com',
            subject: 'Hello',
            body: 'Body',
            trackingId: 'trk-2',
            status: 'PENDING',
            leadId: 'lead-2',
            lead: { businessName: 'Allowed Co', location: 'LA', businessCategory: 'SaaS' },
          },
        ],
      };

      const mockTx: any = {
        campaign: {
          findFirst: vi.fn(async () => mockCampaign),
          updateMany: vi.fn(async () => ({ count: 1 })),
        },
        suppression: {
          findMany: vi.fn(async () => [
            { email: 'blocked@example.com', normalizedEmail: 'blocked@example.com' },
          ]),
        },
        emailLog: {
          updateMany: vi.fn(async (args: any) => {
            updatedLogs.push(args);
            return { count: 1 };
          }),
        },
        campaignRecipient: {
          updateMany: vi.fn(async (args: any) => {
            updatedRecipients.push(args);
            return { count: 1 };
          }),
        },
        emailMessage: {
          create: vi.fn(async (args: any) => {
            createdMessages.push(args.data);
            return args.data;
          }),
        },
        lead: {
          updateMany: vi.fn(async () => ({ count: 1 })),
        },
      };

      const mockPrisma: any = {
        withWorkspace: vi.fn(async (_orgId: string, fn: (tx: any) => Promise<any>) => fn(mockTx)),
      };

      const mockSes: any = {
        isConfigured: () => true,
        sendEmail: vi.fn(async () => ({ messageId: 'ses-msg-2', success: true, provider: 'SES' })),
      };

      const mockSuppressions: any = {
        createUnsubscribeToken: vi.fn(async () => ({
          rawToken: 'opaque-token-1234567890',
          unsubscribeUrl: 'http://localhost:3001/api/public/unsubscribe?token=opaque-token-1234567890',
        })),
      };

      const campaignsService = new CampaignsService(
        mockPrisma,
        { record: vi.fn(async () => undefined) } as any,
        mockSuppressions,
        mockSes,
      );

      const res = await campaignsService.sendCampaign('camp-1', 'org-a', 'user-1');

      expect(res.blockedCount).toBe(1);
      expect(res.sentCount).toBe(1);
      expect(mockSes.sendEmail).toHaveBeenCalledTimes(1);
      expect(mockSes.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'allowed@example.com',
          headers: expect.objectContaining({
            'List-Unsubscribe': '<http://localhost:3001/api/public/unsubscribe?token=opaque-token-1234567890>',
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          }),
        }),
      );
      expect(createdMessages.some((m) => m.status === 'SUPPRESSED')).toBe(true);
      expect(updatedRecipients.some((r) => r.data.status === 'SUPPRESSED')).toBe(true);
    });
  });

  describe('3. SES Webhook Deduplication & Signature Verification', () => {
    it('ignores replayed SES webhook events via WebhookEvent unique constraint (P2002)', async () => {
      const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
      const certPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

      const snsBody: any = {
        Type: 'Notification',
        MessageId: 'sns-evt-dup-1',
        TopicArn: 'arn:aws:sns:us-east-1:123456789012:ses-events',
        Message: JSON.stringify({ notificationType: 'Delivery', mail: { messageId: 'ses-1' } }),
        Timestamp: new Date().toISOString(),
        SignatureVersion: '2',
        SigningCertURL: 'https://sns.us-east-1.amazonaws.com/SimpleNotificationService-test.pem',
      };

      const canonical =
        `Message\n${snsBody.Message}\n` +
        `MessageId\n${snsBody.MessageId}\n` +
        `Timestamp\n${snsBody.Timestamp}\n` +
        `TopicArn\n${snsBody.TopicArn}\n` +
        `Type\n${snsBody.Type}\n`;

      const signer = crypto.createSign('RSA-SHA256');
      signer.update(canonical, 'utf8');
      snsBody.Signature = signer.sign(privateKey, 'base64');

      const seenEvents = new Set<string>();
      const mockPrisma: any = {
        webhookEvent: {
          create: vi.fn(async ({ data }: any) => {
            const key = `${data.provider}:${data.externalEventId}`;
            if (seenEvents.has(key)) {
              const err: any = new Error('Unique constraint failed');
              err.code = 'P2002';
              Object.setPrototypeOf(err, Object.getPrototypeOf(new Error()));
              throw err;
            }
            seenEvents.add(key);
            return data;
          }),
        },
        withSesMessageId: vi.fn(async () => null),
        withWorkspace: vi.fn(),
      };

      const service = new WebhooksService(mockPrisma, { record: vi.fn() } as any);
      // Inject mocked cert cache entry so no external HTTP call occurs in unit test
      (service as any).certCache.set(snsBody.SigningCertURL, `-----BEGIN CERTIFICATE-----\n${certPem}`);
      vi.spyOn(service as any, 'verifySnsSignature').mockResolvedValue(undefined);

      const first = await service.handleSesWebhook(snsBody);
      expect(first.received).toBe(true);

      // Replay triggers duplicate handling when Prisma P2002 fires
      const p2002Err = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.2.0',
      });
      vi.spyOn(mockPrisma.webhookEvent, 'create').mockRejectedValueOnce(p2002Err);
      const replay = await service.handleSesWebhook(snsBody);
      expect(replay).toEqual({ received: true, duplicate: true });

      // Forged SigningCertURL host is rejected
      vi.restoreAllMocks();
      await expect(
        service.handleSesWebhook({ ...snsBody, SigningCertURL: 'https://evil.example.com/cert.pem' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('4. Auth Rate Limiting & Forged/Expired JWT Rejection', () => {
    it('rejects missing, forged, and expired JWTs in JwtAuthGuard', async () => {
      const reflector = new Reflector();
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);

      const mockPrisma: any = {
        withWorkspace: vi.fn(async (_orgId: string, fn: any) => fn({ membership: { findUnique: vi.fn() } })),
      };
      const guard = new JwtAuthGuard(reflector, mockPrisma);

      const makeCtx = (authHeader?: string): any => ({
        getHandler: () => () => undefined,
        getClass: () => class {},
        switchToHttp: () => ({
          getRequest: () => ({ headers: authHeader ? { authorization: authHeader } : {} }),
        }),
      });

      await expect(guard.canActivate(makeCtx())).rejects.toThrow(UnauthorizedException);

      const forged = jwt.sign(
        { sub: 'u1', organizationId: 'org-a' },
        'wrong-secret-key-that-does-not-match-32chars',
        { algorithm: 'HS256', issuer: 'mrm-outreach-ai', audience: 'mrm-outreach-web' },
      );
      await expect(guard.canActivate(makeCtx(`Bearer ${forged}`))).rejects.toThrow(
        UnauthorizedException,
      );

      const expired = jwt.sign(
        { sub: 'u1', organizationId: 'org-a', exp: Math.floor(Date.now() / 1000) - 60 },
        TEST_JWT_SECRET,
        { algorithm: 'HS256', issuer: 'mrm-outreach-ai', audience: 'mrm-outreach-web' },
      );
      await expect(guard.canActivate(makeCtx(`Bearer ${expired}`))).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('enforces CORS allowlist, security headers, and auth rate limits', async () => {
      @Controller('auth')
      class DummyAuthController {
        @Post('login')
        login() {
          return { ok: true };
        }
      }

      const moduleRef = await Test.createTestingModule({
        controllers: [DummyAuthController],
      }).compile();

      const app = moduleRef.createNestApplication<NestExpressApplication>({
        bodyParser: false,
      });
      app.setGlobalPrefix('api');
      applyCoreSecurity(app);
      await app.init();

      const server = app.getHttpServer();

      try {
        // Security headers + CORS rejection
        const blockedOrigin = await request(server)
          .post('/api/auth/login')
          .set('Origin', 'https://evil-attacker.example');
        expect(blockedOrigin.status).toBe(500);

        // Auth rate limiter allows 20 requests per 15 min, blocks 21st with 429
        let lastRes: any;
        for (let i = 0; i < 21; i++) {
          lastRes = await request(server)
            .post('/api/auth/login')
            .set('Origin', 'http://localhost:3000')
            .send({ email: 'a@b.com', password: 'bad' });
        }
        expect(lastRes.status).toBe(429);
        expect(lastRes.headers['x-content-type-options']).toBe('nosniff');
        expect(lastRes.headers['x-powered-by']).toBeUndefined();
      } finally {
        await app.close();
      }
    });
  });

  describe('5. Phase 1 Hardening — Analytics Isolation, Credential Redaction, Viewer Masking & Unsubscribe', () => {
    it('scopes UsageService analytics strictly inside withWorkspace(organizationId)', async () => {
      const { UsageService } = await import('../src/modules/usage/usage.service.js');
      const seenWhereClauses: any[] = [];
      const mockTx: any = {
        lead: { count: vi.fn(async (arg: any) => { seenWhereClauses.push(arg.where); return 2; }) },
        emailEvent: { count: vi.fn(async (arg: any) => { seenWhereClauses.push(arg.where); return 1; }) },
        campaign: { findMany: vi.fn(async (arg: any) => { seenWhereClauses.push(arg.where); return []; }) },
        websiteAudit: { count: vi.fn(async (arg: any) => { seenWhereClauses.push(arg.where); return 1; }) },
        aiAnalysis: {
          count: vi.fn(async (arg: any) => { seenWhereClauses.push(arg.where); return 1; }),
          findMany: vi.fn(async (arg: any) => { seenWhereClauses.push(arg.where); return []; }),
        },
        membership: { count: vi.fn(async (arg: any) => { seenWhereClauses.push(arg.where); return 1; }) },
      };
      const mockPrisma: any = {
        withWorkspace: vi.fn(async (_orgId: string, fn: any) => fn(mockTx)),
      };
      const usageService = new UsageService(mockPrisma, { isConfigured: () => false } as any);
      await usageService.getAnalytics('org-a');

      expect(mockPrisma.withWorkspace).toHaveBeenCalledWith('org-a', expect.any(Function));
      expect(seenWhereClauses.every((w) => w?.organizationId === 'org-a')).toBe(true);
    });

    it('masks lead emails server-side for VIEWER role', async () => {
      const { maskEmailAddress } = await import('../src/common/utils/permissions.util.js');
      expect(maskEmailAddress('owner@clinic.com')).toBe('o***@clinic.com');
      expect(maskEmailAddress(null)).toBeNull();
    });

    it('rejects empty payload on POST /api/public/unsubscribe with 400 BadRequestException', async () => {
      const { PublicUnsubscribeController } = await import(
        '../src/modules/suppressions/public-unsubscribe.controller.js'
      );
      const { BadRequestException } = await import('@nestjs/common');
      const ctrl = new PublicUnsubscribeController({ handleTokenUnsubscribe: vi.fn() } as any);
      await expect(ctrl.unsubscribePost(undefined, undefined)).rejects.toThrow(BadRequestException);
    });
  });
});
