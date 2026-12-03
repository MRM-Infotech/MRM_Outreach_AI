import { Injectable } from '@nestjs/common';
import dns from 'node:dns/promises';
import { EmailValidationStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export interface EmailAnalysisResult {
  normalizedEmail: string;
  status: EmailValidationStatus;
  reasonCode: string;
  suggestedCorrection: string | null; // Suggested only — NEVER silently applied
  checkedAt: Date;
}

const EMAIL_SYNTAX_RE =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'getnada.com',
]);

const ROLE_BASED_PREFIXES = new Set([
  'info',
  'support',
  'admin',
  'sales',
  'contact',
  'hello',
  'noreply',
  'no-reply',
  'billing',
  'office',
  'hr',
  'marketing',
]);

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gnail.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
};

const DNS_TIMEOUT_MS = 4000;
const STALE_DAYS_DEFAULT = 30;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('DNS_TIMEOUT')), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export function isValidationStale(
  checkedAt: Date | null | undefined,
  maxAgeDays = STALE_DAYS_DEFAULT,
): boolean {
  if (!checkedAt) return true;
  const ageMs = Date.now() - checkedAt.getTime();
  return ageMs > maxAgeDays * 24 * 60 * 60 * 1000;
}

export async function analyzeEmailAddress(
  rawEmail: string,
): Promise<EmailAnalysisResult> {
  const checkedAt = new Date();
  const normalizedEmail = rawEmail.trim().toLowerCase();

  if (
    !normalizedEmail ||
    normalizedEmail.length > 320 ||
    !EMAIL_SYNTAX_RE.test(normalizedEmail)
  ) {
    return {
      normalizedEmail,
      status: EmailValidationStatus.INVALID,
      reasonCode: 'INVALID_SYNTAX',
      suggestedCorrection: null,
      checkedAt,
    };
  }

  const [localPart, domain] = normalizedEmail.split('@');
  const typoTarget = COMMON_DOMAIN_TYPOS[domain];
  const suggestedCorrection = typoTarget ? `${localPart}@${typoTarget}` : null;

  if (typoTarget) {
    return {
      normalizedEmail,
      status: EmailValidationStatus.RISKY,
      reasonCode: 'POSSIBLE_DOMAIN_TYPO',
      suggestedCorrection,
      checkedAt,
    };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      normalizedEmail,
      status: EmailValidationStatus.RISKY,
      reasonCode: 'DISPOSABLE_DOMAIN',
      suggestedCorrection: null,
      checkedAt,
    };
  }

  // DNS MX check with A-record fallback (no in-house SMTP probing from SES infra)
  let hasMailRecord = false;
  try {
    const mxRecords = await withTimeout(dns.resolveMx(domain), DNS_TIMEOUT_MS);
    hasMailRecord = mxRecords.length > 0;
  } catch (err: any) {
    if (
      err?.message === 'DNS_TIMEOUT' ||
      err?.code === 'ETIMEOUT' ||
      err?.code === 'SERVFAIL'
    ) {
      return {
        normalizedEmail,
        status: EmailValidationStatus.UNKNOWN,
        reasonCode: 'DNS_LOOKUP_TIMEOUT',
        suggestedCorrection: null,
        checkedAt,
      };
    }
    if (err?.code === 'ENOTFOUND') {
      return {
        normalizedEmail,
        status: EmailValidationStatus.INVALID,
        reasonCode: 'DOMAIN_NOT_FOUND',
        suggestedCorrection: null,
        checkedAt,
      };
    }
    // ENODATA on MX -> check fallback A record
    try {
      const aRecords = await withTimeout(dns.resolve4(domain), DNS_TIMEOUT_MS);
      hasMailRecord = aRecords.length > 0;
    } catch (aErr: any) {
      if (aErr?.message === 'DNS_TIMEOUT' || aErr?.code === 'ETIMEOUT') {
        return {
          normalizedEmail,
          status: EmailValidationStatus.UNKNOWN,
          reasonCode: 'DNS_LOOKUP_TIMEOUT',
          suggestedCorrection: null,
          checkedAt,
        };
      }
      return {
        normalizedEmail,
        status: EmailValidationStatus.INVALID,
        reasonCode: 'NO_MX_OR_A_RECORD',
        suggestedCorrection: null,
        checkedAt,
      };
    }
  }

  if (!hasMailRecord) {
    return {
      normalizedEmail,
      status: EmailValidationStatus.INVALID,
      reasonCode: 'NO_MX_RECORD',
      suggestedCorrection: null,
      checkedAt,
    };
  }

  if (ROLE_BASED_PREFIXES.has(localPart)) {
    return {
      normalizedEmail,
      status: EmailValidationStatus.RISKY,
      reasonCode: 'ROLE_BASED_ADDRESS',
      suggestedCorrection: null,
      checkedAt,
    };
  }

  return {
    normalizedEmail,
    status: EmailValidationStatus.VALID,
    reasonCode: 'SYNTAX_AND_MX_PASSED',
    suggestedCorrection: null,
    checkedAt,
  };
}

@Injectable()
export class EmailAnalyzerService {
  constructor(private readonly prisma: PrismaService) {}

  analyzeEmailAddress(rawEmail: string): Promise<EmailAnalysisResult> {
    return analyzeEmailAddress(rawEmail);
  }

  isValidationStale(checkedAt: Date | null | undefined, maxAgeDays?: number): boolean {
    return isValidationStale(checkedAt, maxAgeDays);
  }

  async validateWorkspaceLeads(
    organizationId: string,
    leadIds?: string[],
    onlyStale = true,
  ): Promise<{ checked: number; valid: number; invalid: number; risky: number; unknown: number }> {
    const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where: {
          organizationId,
          deletedAt: null,
          businessEmail: { not: null },
          ...(leadIds && leadIds.length > 0 ? { id: { in: leadIds } } : {}),
        },
        select: {
          id: true,
          businessEmail: true,
          emailCheckedAt: true,
        },
        take: 250,
      }),
    );

    const targets = onlyStale
      ? leads.filter((l) => isValidationStale(l.emailCheckedAt))
      : leads;

    let valid = 0;
    let invalid = 0;
    let risky = 0;
    let unknown = 0;

    for (const lead of targets) {
      if (!lead.businessEmail) continue;
      const result = await analyzeEmailAddress(lead.businessEmail);

      if (result.status === EmailValidationStatus.VALID) valid++;
      else if (result.status === EmailValidationStatus.INVALID) invalid++;
      else if (result.status === EmailValidationStatus.RISKY) risky++;
      else unknown++;

      await this.prisma.withWorkspace(organizationId, (tx) =>
        tx.lead.updateMany({
          where: { id: lead.id, organizationId },
          data: {
            emailStatus: result.status,
            verificationStatus: result.status as unknown as VerificationStatus,
            emailReasonCode: result.reasonCode,
            emailSuggestion: result.suggestedCorrection,
            emailCheckedAt: result.checkedAt,
          },
        }),
      );
    }

    return { checked: targets.length, valid, invalid, risky, unknown };
  }
}
