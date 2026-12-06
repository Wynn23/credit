import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import type { CreditStatus } from '../types/models';

interface StatusBadgeProps {
  status: CreditStatus;
  overdueDays?: number;
  daysUntil?: number | null;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  overdueDays = 0,
  daysUntil = null,
}) => {
  if (status === 'paid') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Lunas
      </span>
    );
  }

  if (status === 'overdue') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/12 px-2.5 py-1 text-[11px] font-bold text-rose-300">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        {overdueDays > 0 ? `Telat ${overdueDays}h` : 'Menunggak'}
      </span>
    );
  }

  if (status === 'due_soon') {
    const label = daysUntil === 0 ? 'Jatuh Tempo' : `H-${daysUntil ?? 0}`;
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-bold text-amber-300">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </span>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/12 px-2.5 py-1 text-[11px] font-bold text-sky-300">
      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
      Aktif
    </span>
  );
};
