import React from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  CloudOff,
  HelpCircle,
  Inbox,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { Button } from './button';

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading content" className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-xl border border-[#E3E0F4] bg-white p-4"
          >
            <div className="h-3 w-24 rounded bg-[#EAE6F4]" />
            <div className="mt-4 h-6 w-16 rounded bg-[#EAE6F4]" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="my-2.5 h-8 animate-pulse rounded-lg bg-[#F5F2FF]"
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#E3E0F4] bg-white p-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F2EFFF] text-[#3525CD]">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-1">
        <h2 className="font-headline text-base font-semibold text-[#1B1B24]">{title}</h2>
        <p className="text-sm text-[#464555]">{description}</p>
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function ForbiddenState({
  message = 'Your current workspace role does not have permission to view or modify this area.',
}: {
  message?: string;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#BA1A1A]/30 bg-white p-10 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFDAD6] text-[#93000A]">
        <Ban className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-1">
        <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
          Access restricted (403)
        </h2>
        <p className="text-sm text-[#464555]">{message}</p>
      </div>
    </div>
  );
}

export function NotAvailableState({
  feature,
  endpoint,
  gapId,
}: {
  feature: string;
  endpoint: string;
  gapId: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#E3E0F4] bg-[#F5F2FF] p-4 text-xs text-[#1B1B24]">
      <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-[#3525CD]" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-semibold">Not available yet on backend ({gapId})</p>
        <p className="text-[#464555]">
          {feature} expects <code className="font-mono text-[#3525CD]">{endpoint}</code>. See{' '}
          <code className="font-mono">docs/api-gaps.md</code> for the contract details.
        </p>
      </div>
    </div>
  );
}

export function ErrorState({
  message,
  requestId,
  onRetry,
}: {
  message: string;
  requestId?: string | null;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#BA1A1A]/30 bg-white p-5 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFDAD6] text-[#93000A]">
          <CloudOff className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-[#1B1B24]">Unable to load data</p>
          <p className="text-xs text-[#464555]">{message}</p>
          {requestId && (
            <p className="font-mono text-[11px] text-[#464555]">Request ID: {requestId}</p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button variant="primary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export type ChipTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function StatusChip({
  tone,
  label,
}: {
  tone: ChipTone;
  label: string;
}) {
  const styles: Record<ChipTone, string> = {
    success: 'bg-[#DCFCE7] text-[#14532D]',
    warning: 'bg-[#FEF3C7] text-[#78350F]',
    danger: 'bg-[#FFDAD6] text-[#93000A]',
    info: 'bg-[#DBEAFE] text-[#1E3A8A]',
    neutral: 'bg-[#EAE6F4] text-[#464555]',
  };

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? ShieldAlert
        : tone === 'danger'
          ? AlertCircle
          : tone === 'info'
            ? Clock
            : HelpCircle;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${styles[tone]}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
