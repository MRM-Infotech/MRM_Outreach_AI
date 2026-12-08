import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { validateEnv } from './config/env';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { QueueModule } from './common/queues/queue.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { V11WorkerLifecycle } from './workers/v11-worker.lifecycle';

// Integrations
import { GeminiProvider } from './integrations/ai/gemini.provider';
import { SesProvider } from './integrations/email/ses.provider';

// Modules
import { AuthModule } from './modules/auth/auth.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { UsersModule } from './modules/users/users.module';
import { LeadsModule } from './modules/leads/leads.module';
import { ImportsModule } from './modules/imports/imports.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { WebsiteAuditModule } from './modules/website-audit/website-audit.module';
import { MlModule } from './modules/ml/ml.module';
import { AiAnalysisModule } from './modules/ai-analysis/ai-analysis.module';
import { ServiceOfferingsModule } from './modules/service-offerings/service-offerings.module';
import { EmailTemplatesModule } from './modules/email-templates/email-templates.module';
import { EmailDraftsModule } from './modules/email-drafts/email-drafts.module';
import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { CampaignRecipientsModule } from './modules/campaign-recipients/campaign-recipients.module';
import { SendingAccountsModule } from './modules/sending-accounts/sending-accounts.module';
import { SmtpAccountsModule } from './modules/smtp-accounts/smtp-accounts.module';
import { EmailDeliveryModule } from './modules/email-delivery/email-delivery.module';
import { EmailEventsModule } from './modules/email-events/email-events.module';
import { SuppressionsModule } from './modules/suppressions/suppressions.module';
import { AutomationModule } from './modules/automation/automation.module';
import { UsageModule } from './modules/usage/usage.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { SavedViewsModule } from './modules/saved-views/saved-views.module';
import { ScrapeJobsModule } from './modules/scrape-jobs/scrape-jobs.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { AiWriterModule } from './modules/ai-writer/ai-writer.module';
import { ExportsModule } from './modules/exports/exports.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', 'apps/api/.env', '../../.env'],
      validate: validateEnv,
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    QueueModule,
    AuthModule,
    OrganizationsModule,
    UsersModule,
    LeadsModule,
    ImportsModule,
    ContactsModule,
    WebsiteAuditModule,
    MlModule,
    AiAnalysisModule,
    ServiceOfferingsModule,
    EmailTemplatesModule,
    EmailDraftsModule,
    CampaignsModule,
    CampaignRecipientsModule,
    SendingAccountsModule,
    SmtpAccountsModule,
    EmailDeliveryModule,
    EmailEventsModule,
    SuppressionsModule,
    AutomationModule,
    UsageModule,
    AuditLogsModule,
    DashboardModule,
    SavedViewsModule,
    ScrapeJobsModule,
    WebhooksModule,
    AiWriterModule,
    ExportsModule,
    IntegrationsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    GeminiProvider,
    SesProvider,
    V11WorkerLifecycle,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
  exports: [GeminiProvider, SesProvider],
})
export class AppModule {}
