import React, { useState } from 'react';
import {
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  Pencil,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { warningHaptic } from '../services/haptics';
import type { EnrichedCredit } from '../types/models';
import { formatDateID, formatRupiah } from '../utils/format';
import { BottomSheet } from './BottomSheet';
import { ConfirmDialog } from './ConfirmDialog';
import { StatusBadge } from './StatusBadge';

interface CreditDetailSheetProps {
  credit: EnrichedCredit | null;
  onClose: () => void;
  onEditCredit: (credit: EnrichedCredit) => void;
  onPayCredit: (creditId: string, suggestedAmount?: number, installmentNumber?: number) => void;
}

export const CreditDetailSheet: React.FC<CreditDetailSheetProps> = ({
  credit,
  onClose,
  onEditCredit,
  onPayCredit,
}) => {
  const { removeCredit, removePayment, showToast } = useAppData();
  const [confirmDeleteCredit, setConfirmDeleteCredit] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<string | null>(null);

  if (!credit) return null;

  const handleDeleteCredit = async () => {
    await removeCredit(credit.id);
    await warningHaptic();
    showToast(`Kredit "${credit.itemName}" dihapus.`, 'info');
    setConfirmDeleteCredit(false);
    onClose();
  };

  const handleDeletePayment = async () => {
    if (!paymentToDelete) return;
    await removePayment(paymentToDelete);
    await warningHaptic();
    showToast('Pembayaran dihapus & sisa utang diperbarui.', 'info');
    setPaymentToDelete(null);
  };

  return (
    <>
      <BottomSheet
        open={Boolean(credit)}
        onClose={onClose}
        title={credit.itemName}
        subtitle={`${credit.customerName} • ${credit.itemCategory}`}
      >
        <div className="space-y-5">
          {/* Header Summary Card */}
          <div className="rounded-2xl border border-white/8 bg-white/[0.05] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-xl bg-black/30 px-2.5 py-1 text-xs font-semibold text-[#94A3B8]">
                {credit.paymentType === 'fixed'
                  ? `Cicilan Tetap • ${credit.tenorMonths} Bulan`
                  : 'Pembayaran Fleksibel'}
              </span>
              <StatusBadge
                status={credit.status}
                overdueDays={credit.overdueDays}
                daysUntil={credit.daysUntilNextDue}
              />
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-[#94A3B8]">Sisa Utang</p>
                <p className="font-mono-num mt-0.5 text-2xl font-extrabold text-[#F3F6FB]">
                  {formatRupiah(credit.remainingDebt)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#94A3B8]">Progress Lunas</p>
                <p className="font-mono-num mt-0.5 text-base font-bold text-emerald-400">
                  {credit.progressPercent}%
                </p>
              </div>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/30">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  credit.status === 'overdue'
                    ? 'bg-rose-500'
                    : credit.status === 'paid'
                      ? 'bg-emerald-400'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${credit.progressPercent}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-white/8 pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Harga Barang</span>
                <span className="font-mono-num font-semibold text-[#F3F6FB]">
                  {formatRupiah(credit.itemPrice)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Margin/Jasa</span>
                <span className="font-mono-num font-semibold text-[#F3F6FB]">
                  {formatRupiah(credit.marginAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Uang Muka (DP)</span>
                <span className="font-mono-num font-semibold text-[#F3F6FB]">
                  {formatRupiah(credit.downPayment)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Pokok Utang</span>
                <span className="font-mono-num font-semibold text-[#F3F6FB]">
                  {formatRupiah(credit.principalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Sudah Dibayar</span>
                <span className="font-mono-num font-semibold text-emerald-400">
                  {formatRupiah(credit.totalPaid)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">Tgl Mulai</span>
                <span className="font-semibold text-[#F3F6FB]">
                  {formatDateID(credit.startDate)}
                </span>
              </div>
            </div>

            {credit.notes && (
              <p className="mt-3 rounded-xl bg-black/30 px-3 py-2 text-xs text-[#94A3B8]">
                {credit.notes}
              </p>
            )}
          </div>

          {/* Primary Pay CTA if remaining > 0 */}
          {credit.remainingDebt > 0 && (
            <button
              type="button"
              onClick={() => onPayCredit(credit.id)}
              className="android-press flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl gradient-primary px-5 text-sm font-extrabold"
            >
              <Banknote className="h-4 w-4" aria-hidden="true" />
              {credit.paymentType === 'fixed'
                ? 'Catat Pembayaran Cicilan'
                : 'Catat Pembayaran Fleksibel'}
            </button>
          )}

          {/* Installment Schedule (Fixed) or Due Date (Flexible) */}
          {credit.paymentType === 'fixed' ? (
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#F3F6FB]">
                  Jadwal Angsuran ({credit.paidInstallmentsCount}/{credit.tenorMonths})
                </h3>
              </div>
              <div className="space-y-2">
                {credit.installments.map((inst) => (
                  <div
                    key={inst.number}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-black/30 px-3.5 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          inst.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : inst.status === 'overdue'
                              ? 'bg-rose-500/15 text-rose-400'
                              : inst.status === 'due_soon'
                                ? 'bg-amber-500/15 text-amber-400'
                                : 'bg-white/[0.05] text-[#94A3B8]'
                        }`}
                      >
                        {inst.status === 'paid' ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ) : inst.status === 'overdue' ? (
                          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <span>#{inst.number}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#F3F6FB]">
                            Angsuran ke-{inst.number}
                          </span>
                          {inst.status === 'partial' && (
                            <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                              Sebagian
                            </span>
                          )}
                          {inst.status === 'overdue' && (
                            <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                              Telat {Math.abs(inst.daysUntilDue)}h
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          <span>{formatDateID(inst.dueDate)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <div className="font-mono-num text-xs font-bold text-[#F3F6FB]">
                          {formatRupiah(inst.expectedAmount)}
                        </div>
                        {inst.paidAmount > 0 && inst.remainingAmount > 0 && (
                          <div className="font-mono-num text-[10px] text-amber-300">
                            Sisa {formatRupiah(inst.remainingAmount)}
                          </div>
                        )}
                      </div>
                      {inst.remainingAmount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onPayCredit(credit.id, inst.remainingAmount, inst.number)
                          }
                          className="android-press min-h-9 rounded-xl bg-emerald-500/15 px-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                        >
                          Bayar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-2xl border border-white/8 bg-black/30 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-[#F3F6FB]">Target Jatuh Tempo</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {credit.status === 'paid'
                      ? 'Kredit telah dilunasi'
                      : formatDateID(credit.nextDueDate)}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#94A3B8]">Bebas nominal</span>
            </div>
          )}

          {/* Payment History for this Credit */}
          <div>
            <h3 className="mb-2.5 text-sm font-bold text-[#F3F6FB]">
              Riwayat Pembayaran ({credit.payments.length})
            </h3>
            {credit.payments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/8 bg-black/20 px-4 py-5 text-center text-xs text-[#94A3B8]">
                Belum ada pembayaran yang tercatat untuk kredit ini.
              </div>
            ) : (
              <div className="space-y-2">
                {credit.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-black/30 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-sm font-bold text-emerald-400">
                          +{formatRupiah(p.amount)}
                        </span>
                        <span className="rounded-lg bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold text-[#94A3B8]">
                          {p.paymentMethod}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                        {formatDateID(p.paymentDate)}
                        {p.notes ? ` • ${p.notes}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaymentToDelete(p.id)}
                      aria-label="Hapus transaksi pembayaran"
                      className="android-press flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#94A3B8] hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-white/8 pt-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditCredit(credit);
              }}
              className="android-press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/8 bg-white/[0.05] px-4 text-sm font-semibold text-[#F3F6FB]"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit Kredit
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteCredit(true)}
              className="android-press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 text-sm font-semibold text-rose-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Hapus Kredit
            </button>
          </div>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={confirmDeleteCredit}
        title="Hapus Data Kredit?"
        description={`Kredit "${credit.itemName}" milik ${credit.customerName} beserta seluruh riwayat pembayarannya akan dihapus permanen.`}
        confirmLabel="Hapus Kredit"
        onConfirm={handleDeleteCredit}
        onCancel={() => setConfirmDeleteCredit(false)}
      />

      <ConfirmDialog
        open={Boolean(paymentToDelete)}
        title="Hapus Pembayaran?"
        description="Nominal pembayaran ini akan dihapus dan sisa utang akan dihitung ulang secara otomatis."
        confirmLabel="Hapus"
        onConfirm={handleDeletePayment}
        onCancel={() => setPaymentToDelete(null)}
      />
    </>
  );
};
