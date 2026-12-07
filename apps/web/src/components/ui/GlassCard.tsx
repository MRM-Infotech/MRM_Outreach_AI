import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_MAP = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function GlassCard({
  children,
  className = '',
  interactive = false,
  padding = 'md',
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={`rounded-xl border border-[#E3E0F4] bg-white shadow-xs ${PADDING_MAP[padding]} ${
        interactive ? 'transition-colors hover:border-[#3525CD]/30 hover:bg-[#F5F2FF]/40' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

interface MetricTileProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  accent?: boolean;
}

export function MetricTile({ label, value, hint, icon, accent = false }: MetricTileProps) {
  return (
    <GlassCard interactive padding="md" className="relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-zinc-400 uppercase">{label}</p>
          <p
            className={`text-2xl font-semibold tracking-tight ${
              accent ? 'text-[#C6F432]' : 'text-white'
            }`}
          >
            {value}
          </p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
            accent
              ? 'border-[#C6F432]/30 bg-[#C6F432]/10 text-[#C6F432]'
              : 'border-white/10 bg-white/5 text-zinc-200'
          }`}
        >
          {icon}
        </div>
      </div>
      {hint && <p className="mt-3 text-xs text-zinc-400">{hint}</p>}
    </GlassCard>
  );
}
