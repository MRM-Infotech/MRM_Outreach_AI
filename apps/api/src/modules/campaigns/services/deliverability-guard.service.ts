import { Injectable } from '@nestjs/common';
import { EmailValidationStatus, Prisma } from '@prisma/client';
import { isValidationStale } from '../../leads/services/email-analyzer.service';
import { isEmailBlocklisted } from '../../../common/utils/email-renderer.util';

export interface AutoPauseConfig {
  minSampleSize: number;      // e.g., 50 emails sent before rate triggers pause
  maxBounceRate: number;      // e.g., 0.05 (5%)
  maxComplaintRate: number;   // e.g., 0.001 (0.1%)
}

export const DEFAULT_AUTO_PAUSE: AutoPauseConfig = {
  minSampleSize: 50,
  maxBounceRate: 0.05,
  maxComplaintRate: 0.001,
};

export interface SendEligibilityResult {
  allowed: boolean;
  reason?: string;
  needsRecheck?: boolean;
}

export async function checkLeadCampaignEligibility(params: {
  tx: Prisma.TransactionClient;
  workspaceId: string;
  lead: {
    normalizedEmail: string | null;
    emailStatus: EmailValidationStatus | null;
    emailCheckedAt: Date | null;
  };
  allowRiskyConfirmedByUser: boolean;
  allowUnknownPolicy: boolean;
}): Promise<SendEligibilityResult> {
  const { lead } = params;

  if (!lead.normalizedEmail) {
    return { allowed: false, reason: 'NO_EMAIL_ADDRESS' };
  }

  // Always check workspace suppression list first (exact match + domain wildcard)
  const exactSuppressed = await params.tx.suppression.findUnique({
    where: {
      organizationId_normalizedEmail: {
        organizationId: params.workspaceId,
        normalizedEmail: lead.normalizedEmail,
      },
    },
  });

  if (exactSuppressed) {
    return { allowed: false, reason: `SUPPRESSED_${exactSuppressed.reason}` };
  }

  const domainWildcards = await params.tx.suppression.findMany({
    where: {
      organizationId: params.workspaceId,
      normalizedEmail: { startsWith: '@' },
    },
    select: { email: true, normalizedEmail: true },
  });

  if (isEmailBlocklisted(lead.normalizedEmail, domainWildcards)) {
    return { allowed: false, reason: 'SUPPRESSED_DOMAIN' };
  }

  if (isValidationStale(lead.emailCheckedAt)) {
    return { allowed: false, reason: 'VALIDATION_STALE', needsRecheck: true };
  }

  switch (lead.emailStatus) {
    case EmailValidationStatus.VALID:
      return { allowed: true };
    case EmailValidationStatus.INVALID:
      return { allowed: false, reason: 'EMAIL_INVALID_BLOCKED' };
    case EmailValidationStatus.RISKY:
      return params.allowRiskyConfirmedByUser
        ? { allowed: true }
        : { allowed: false, reason: 'RISKY_REQUIRES_EXPLICIT_CONFIRMATION' };
    case EmailValidationStatus.UNKNOWN:
    default:
      return params.allowUnknownPolicy
        ? { allowed: true }
        : { allowed: false, reason: 'UNKNOWN_BLOCKED_BY_POLICY' };
  }
}

export function shouldAutoPauseCampaign(
  stats: { sentCount: number; hardBounceCount: number; complaintCount: number },
  config: AutoPauseConfig = DEFAULT_AUTO_PAUSE,
): { pause: boolean; reason?: string } {
  // Require minimum sample size before triggering auto-pause
  if (stats.sentCount < config.minSampleSize) {
    return { pause: false };
  }

  const bounceRate = stats.hardBounceCount / stats.sentCount;
  if (bounceRate >= config.maxBounceRate) {
    return {
      pause: true,
      reason: `Bounce rate ${(bounceRate * 100).toFixed(2)}% exceeded threshold`,
    };
  }

  const complaintRate = stats.complaintCount / stats.sentCount;
  if (complaintRate >= config.maxComplaintRate) {
    return {
      pause: true,
      reason: `Complaint rate ${(complaintRate * 100).toFixed(3)}% exceeded threshold`,
    };
  }

  return { pause: false };
}

@Injectable()
export class DeliverabilityGuardService {
  checkLeadCampaignEligibility(params: {
    tx: Prisma.TransactionClient;
    workspaceId: string;
    lead: {
      normalizedEmail: string | null;
      emailStatus: EmailValidationStatus | null;
      emailCheckedAt: Date | null;
    };
    allowRiskyConfirmedByUser: boolean;
    allowUnknownPolicy: boolean;
  }) {
    return checkLeadCampaignEligibility(params);
  }

  shouldAutoPauseCampaign(
    stats: { sentCount: number; hardBounceCount: number; complaintCount: number },
    config?: AutoPauseConfig,
  ) {
    return shouldAutoPauseCampaign(stats, config);
  }
}
