import React from 'react';

export type BadgeColor = 'emerald' | 'amber' | 'rose' | 'blue' | 'purple' | 'slate';

const colorStyles: Record<BadgeColor, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  purple: 'bg-purple-50 text-purple-800 border-purple-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

const dotStyles: Record<BadgeColor, string> = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  blue: 'bg-blue-600',
  purple: 'bg-purple-600',
  slate: 'bg-slate-500',
};

interface BadgeProps {
  color?: BadgeColor;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  color = 'slate',
  dot = false,
  children,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colorStyles[color]} ${className}`}
  >
    {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotStyles[color]}`} />}
    {children}
  </span>
);
