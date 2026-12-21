import React from 'react';

interface StatCardProps {
  label: string;
  value: string;
  meta: string;
  tone?: 'default' | 'positive' | 'warning' | 'danger';
  loading?: boolean;
}

export function StatCard({
  label,
  value,
  meta,
  tone = 'default',
  loading = false,
}: StatCardProps) {
  const metaColor =
    tone === 'positive'
      ? 'text-[#0F624A]'
      : tone === 'warning'
        ? 'text-amber-700'
        : tone === 'danger'
          ? 'text-red-700'
          : 'text-slate-500';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between min-w-0">
      <span className="text-[13px] font-medium text-slate-600 truncate">{label}</span>
      {loading ? (
        <div className="mt-3 h-8 w-28 bg-slate-100 rounded-md animate-pulse" />
      ) : (
        <div className="mt-2.5 text-[26px] font-semibold tracking-tight text-slate-900 font-mono tabular-nums truncate">
          {value}
        </div>
      )}
      <span className={`mt-2 text-xs truncate ${metaColor}`}>{meta}</span>
    </div>
  );
}
