'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MailX,
  XCircle,
} from 'lucide-react';

export type EmailValidationStatusValue =
  | 'VALID'
  | 'INVALID'
  | 'RISKY'
  | 'UNKNOWN'
  | null
  | undefined;

interface EmailStatusBadgeProps {
  status: EmailValidationStatusValue;
  reasonCode?: string | null;
  suggestion?: string | null;
  hasEmail?: boolean;
}

const STATUS_CONFIG: Record<
  'VALID' | 'INVALID' | 'RISKY' | 'UNKNOWN',
  { label: string; className: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  VALID: {
    label: 'Valid',
    className:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
    Icon: CheckCircle2,
  },
  INVALID: {
    label: 'Invalid',
    className:
      'bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-800',
    Icon: XCircle,
  },
  RISKY: {
    label: 'Risky',
    className:
      'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
    Icon: AlertTriangle,
  },
  UNKNOWN: {
    label: 'Unknown',
    className:
      'bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700',
    Icon: HelpCircle,
  },
};

export default function EmailStatusBadge({
  status,
  reasonCode,
  suggestion,
  hasEmail = true,
}: EmailStatusBadgeProps) {
  if (!hasEmail || !status) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-800">
        <MailX className="h-3 w-3" />
        No Email
      </span>
    );
  }

  const config = STATUS_CONFIG[status];
  const Icon = config.Icon;
  const formattedReason = reasonCode ? reasonCode.replace(/_/g, ' ').toLowerCase() : null;

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <span
        title={formattedReason ?? config.label}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${config.className}`}
      >
        <Icon className="h-3 w-3 shrink-0" />
        <span>{config.label}</span>
      </span>

      {formattedReason && (
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          {formattedReason}
        </span>
      )}

      {suggestion && (
        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          Did you mean: {suggestion}
        </span>
      )}
    </div>
  );
}
