import React from 'react';
import { AlertTriangle, BellRing, CheckCircle2, Clock } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { formatDateID, formatRupiah } from '../utils/format';
import { BottomSheet } from './BottomSheet';

interface NotificationSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectCredit: (creditId: string) => void;
  onPayCredit: (creditId: string, amountDue: number) => void;
}

export const NotificationSheet: React.FC<NotificationSheetProps> = ({
  open,
  onClose,
  onSelectCredit,
  onPayCredit,
}) => {
  const { notifications, settings } = useAppData();

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Notifikasi Jatuh Tempo"
      subtitle={`Pengingat aktif H-${settings.reminderDaysBefore} sebelum jatuh tempo`}
    >
      {notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/8 bg-black/30 px-5 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-bold text-[#F3F6FB]">Semua Tagihan Terkendali</p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Tidak ada tagihan yang menunggak atau jatuh tempo dalam {settings.reminderDaysBefore} hari ke depan.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => {
            const isOverdue = n.severity === 'overdue';
            const isToday = n.severity === 'due_today';
            return (
              <div
                key={n.id}
                className={`rounded-2xl border p-3.5 ${
                  isOverdue
                    ? 'border-rose-500/35 bg-rose-500/10'
                    : isToday
                      ? 'border-amber-500/35 bg-amber-500/10'
                      : 'border-white/8 bg-white/[0.05]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      isOverdue
                        ? 'bg-rose-500/20 text-rose-300'
                        : isToday
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {isOverdue ? (
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    ) : isToday ? (
                      <BellRing className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Clock className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F3F6FB]">{n.title}</span>
                      <span className="font-mono-num text-xs font-bold text-[#F3F6FB]">
                        {formatRupiah(n.amountDue)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#C4CFDF]">{n.message}</p>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">
                      Jatuh tempo: {formatDateID(n.dueDate)}
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPayCredit(n.creditId, n.amountDue);
                        }}
                        className="android-press min-h-9 rounded-xl gradient-primary px-3 text-xs font-extrabold"
                      >
                        Catat Bayar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectCredit(n.creditId);
                        }}
                        className="android-press min-h-9 rounded-xl border border-white/8 bg-black/30 px-3 text-xs font-semibold text-[#F3F6FB]"
                      >
                        Lihat Detail
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </BottomSheet>
  );
};
