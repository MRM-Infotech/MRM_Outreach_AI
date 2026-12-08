import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MailX,
  XCircle,
} from 'lucide-react';
import type { EmailValidationStatus } from '@/contracts';

export type EmailValidationStatusValue = EmailValidationStatus | null | undefined;

interface EmailStatusBadgeProps {
  status?: EmailValidationStatusValue;
  reasonCode?: string | null;
  suggestion?: string | null;
  hasEmail?: boolean;
}

export function EmailStatusBadge({
  status,
  reasonCode,
  suggestion,
  hasEmail = true,
}: EmailStatusBadgeProps) {
  if (!hasEmail) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#EAE6F4] px-2.5 py-0.5 text-[11px] font-medium text-[#464555]">
        <MailX className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>No email</span>
      </span>
    );
  }

  const normalized = status ?? 'UNKNOWN';
  const config =
    normalized === 'VALID'
      ? {
          label: 'Valid',
          classes: 'bg-[#DCFCE7] text-[#14532D]',
          Icon: CheckCircle2,
        }
      : normalized === 'RISKY'
        ? {
            label: 'Risky',
            classes: 'bg-[#FEF3C7] text-[#78350F]',
            Icon: AlertTriangle,
          }
        : normalized === 'INVALID'
          ? {
              label: 'Invalid',
              classes: 'bg-[#FFDAD6] text-[#93000A]',
              Icon: XCircle,
            }
          : {
              label: 'Unknown',
              classes: 'bg-[#EAE6F4] text-[#464555]',
              Icon: HelpCircle,
            };

  const { Icon } = config;
  const reasonLabel = reasonCode ? reasonCode.replace(/_/g, ' ').toLowerCase() : null;

  return (
    <div className="inline-flex flex-col items-start gap-0.5">
      <span
        title={reasonLabel ? `Reason: ${reasonLabel}` : config.label}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${config.classes}`}
      >
        <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{config.label}</span>
      </span>
      {reasonLabel && normalized !== 'VALID' && (
        <span className="text-[11px] text-[#464555]">{reasonLabel}</span>
      )}
      {suggestion && (
        <span className="font-mono text-[11px] text-[#3525CD]">
          Did you mean: {suggestion}
        </span>
      )}
    </div>
  );
}

export default EmailStatusBadge;
