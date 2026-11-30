import React from 'react';

export type KpiAccent = 'navy' | 'emerald' | 'amber' | 'blue' | 'rose' | 'purple';

const topBarMap: Record<KpiAccent, string> = {
  navy: 'bg-[#0A2540]',
  emerald: 'bg-emerald-600',
  amber: 'bg-amber-500',
  blue: 'bg-blue-600',
  rose: 'bg-rose-600',
  purple: 'bg-purple-600',
};

const iconBoxMap: Record<KpiAccent, string> = {
  navy: 'bg-blue-50 text-[#0A2540]',
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  blue: 'bg-blue-50 text-blue-700',
  rose: 'bg-rose-50 text-rose-700',
  purple: 'bg-purple-50 text-purple-700',
};

interface KpiCardProps {
  label: string;
  value: string | number;
  subtext?: React.ReactNode;
  icon: React.ReactNode;
  accent?: KpiAccent;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  subtext,
  icon,
  accent = 'navy',
}) => (
  <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
    <div className={`absolute top-0 left-0 right-0 h-[3px] ${topBarMap[accent]}`} />
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">{label}</p>
        <h3 className="text-2xl font-extrabold text-[#0A2540] mt-1 tracking-tight">{value}</h3>
      </div>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconBoxMap[accent]}`}>
        {icon}
      </div>
    </div>
    {subtext && <div className="mt-3 text-xs text-slate-500 flex items-center gap-1.5">{subtext}</div>}
  </div>
);
