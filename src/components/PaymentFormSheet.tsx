import React, { useEffect, useMemo, useState } from 'react';
import { Banknote } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { successHaptic } from '../services/haptics';
import type { PaymentMethod } from '../types/models';
import { formatInputThousands, formatRupiah, getTodayISO, parseNumericInput } from '../utils/format';
import { BottomSheet } from './BottomSheet';

interface PaymentFormSheetProps {
  open: boolean;
  preselectedCreditId?: string | null;
  suggestedAmount?: number | null;
  suggestedInstallmentNumber?: number | null;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ['Tunai', 'Transfer', 'QRIS', 'E-Wallet'];

export const PaymentFormSheet: React.FC<PaymentFormSheetProps> = ({
  open,
  preselectedCreditId,
  suggestedAmount,
  suggestedInstallmentNumber,
  onClose,
}) => {
  const { enrichedCredits, recordPayment, showToast } = useAppData();

  const activeCredits = useMemo(
    () => enrichedCredits.filter((c) => c.remainingDebt > 0),
    [enrichedCredits],
  );

  const [creditId, setCreditId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedCredit = useMemo(
    () =>
      enrichedCredits.find((c) => c.id === creditId) ??
      activeCredits.find((c) => c.id === creditId) ??
      null,
    [enrichedCredits, activeCredits, creditId],
  );

  useEffect(() => {
    if (!open) return;
    const initialId = preselectedCreditId || activeCredits[0]?.id || '';
    setCreditId(initialId);

    const target = enrichedCredits.find((c) => c.id === initialId);
    let initialAmt = suggestedAmount ?? 0;
    if (!initialAmt && target) {
      if (target.paymentType === 'fixed') {
        const nextInst = target.installments.find((i) => i.remainingAmount > 0);
        initialAmt = nextInst ? nextInst.remainingAmount : target.remainingDebt;
      } else {
        initialAmt = Math.min(target.remainingDebt, target.remainingDebt);
      }
    }

    setAmountStr(initialAmt > 0 ? formatInputThousands(initialAmt) : '');
    setPaymentDate(getTodayISO());
    setPaymentMethod('Tunai');
    setNotes(
      suggestedInstallmentNumber ? `Angsuran ke-${suggestedInstallmentNumber}` : '',
    );
    setError('');
  }, [open, preselectedCreditId, suggestedAmount, suggestedInstallmentNumber, activeCredits, enrichedCredits]);

  const numericAmount = parseNumericInput(amountStr);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCredit) {
      setError('Pilih kredit yang akan dibayar.');
      return;
    }
    if (numericAmount <= 0) {
      setError('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (numericAmount > selectedCredit.remainingDebt) {
      setError(
        `Nominal melebihi sisa utang (${formatRupiah(selectedCredit.remainingDebt)}).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const nextInst =
        selectedCredit.paymentType === 'fixed'
          ? selectedCredit.installments.find((i) => i.remainingAmount > 0)?.number ?? null
          : null;

      await recordPayment({
        creditId: selectedCredit.id,
        amount: numericAmount,
        paymentDate,
        paymentMethod,
        installmentNumber: suggestedInstallmentNumber ?? nextInst,
        notes,
      });
      await successHaptic();
      const willBePaidOff = numericAmount >= selectedCredit.remainingDebt;
      showToast(
        willBePaidOff
          ? `Pembayaran dicatat — Kredit ${selectedCredit.itemName} LUNAS!`
          : `Pembayaran ${formatRupiah(numericAmount)} berhasil dicatat.`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Catat Pembayaran"
      subtitle="Sisa utang akan dihitung ulang secara otomatis"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="pay-credit" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Kredit Pelanggan
          </label>
          <select
            id="pay-credit"
            value={creditId}
            disabled={Boolean(preselectedCreditId)}
            onChange={(e) => {
              const id = e.target.value;
              setCreditId(id);
              const found = enrichedCredits.find((c) => c.id === id);
              if (found) {
                const nextInst = found.installments.find((i) => i.remainingAmount > 0);
                const defAmt =
                  found.paymentType === 'fixed' && nextInst
                    ? nextInst.remainingAmount
                    : found.remainingDebt;
                setAmountStr(formatInputThousands(defAmt));
              }
            }}
            className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none disabled:opacity-75"
          >
            {activeCredits.length === 0 && (
              <option value="">Tidak ada kredit aktif</option>
            )}
            {activeCredits.map((c) => (
              <option key={c.id} value={c.id}>
                {c.customerName} — {c.itemName} (Sisa {formatRupiah(c.remainingDebt)})
              </option>
            ))}
          </select>
        </div>

        {selectedCredit && (
          <div className="rounded-2xl border border-white/8 bg-white/[0.05] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Sisa Utang Saat Ini</span>
              <span className="font-mono-num text-sm font-bold text-[#F3F6FB]">
                {formatRupiah(selectedCredit.remainingDebt)}
              </span>
            </div>
            {selectedCredit.overdueAmount > 0 && (
              <div className="mt-1 flex items-center justify-between text-rose-300">
                <span>Total Tunggakan</span>
                <span className="font-mono-num font-bold">
                  {formatRupiah(selectedCredit.overdueAmount)}
                </span>
              </div>
            )}
            <div className="mt-2.5 flex flex-wrap gap-2">
              {selectedCredit.paymentType === 'fixed' &&
                selectedCredit.installments.find((i) => i.remainingAmount > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextInst = selectedCredit.installments.find(
                        (i) => i.remainingAmount > 0,
                      );
                      if (nextInst) setAmountStr(formatInputThousands(nextInst.remainingAmount));
                    }}
                    className="android-press rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300"
                  >
                    1× Cicilan (
                    {formatRupiah(
                      selectedCredit.installments.find((i) => i.remainingAmount > 0)
                        ?.remainingAmount ?? 0,
                    )}
                    )
                  </button>
                )}
              {selectedCredit.overdueAmount > 0 &&
                selectedCredit.overdueAmount < selectedCredit.remainingDebt && (
                  <button
                    type="button"
                    onClick={() => setAmountStr(formatInputThousands(selectedCredit.overdueAmount))}
                    className="android-press rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300"
                  >
                    Bayar Tunggakan ({formatRupiah(selectedCredit.overdueAmount)})
                  </button>
                )}
              <button
                type="button"
                onClick={() => setAmountStr(formatInputThousands(selectedCredit.remainingDebt))}
                className="android-press rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300"
              >
                Lunasi ({formatRupiah(selectedCredit.remainingDebt)})
              </button>
            </div>
          </div>
        )}

        <div>
          <label htmlFor="pay-amount" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Nominal Pembayaran (Rp) <span className="text-rose-400">*</span>
          </label>
          <input
            id="pay-amount"
            type="text"
            inputMode="numeric"
            value={amountStr}
            onChange={(e) => {
              setAmountStr(formatInputThousands(e.target.value));
              if (error) setError('');
            }}
            placeholder="0"
            className="font-mono-num min-h-14 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-lg font-bold text-emerald-300 placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
          />
          {selectedCredit && numericAmount > 0 && numericAmount <= selectedCredit.remainingDebt && (
            <p className="mt-1.5 text-xs text-[#94A3B8]">
              Sisa utang setelah bayar:{' '}
              <span className="font-mono-num font-bold text-[#F3F6FB]">
                {formatRupiah(selectedCredit.remainingDebt - numericAmount)}
              </span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="pay-date" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Tanggal Bayar
            </label>
            <input
              id="pay-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none"
            />
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">Metode</span>
            <div className="grid grid-cols-2 gap-1.5">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`android-press min-h-10 rounded-xl border px-2 text-xs font-semibold ${
                    paymentMethod === m
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                      : 'border-white/8 bg-black/30 text-[#94A3B8]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="pay-notes" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Catatan (Opsional)
          </label>
          <input
            id="pay-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Misal: Titip lewat keluarga / bukti transfer"
            className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || !selectedCredit}
          className="android-press flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl gradient-primary px-5 text-sm font-extrabold disabled:opacity-50"
        >
          <Banknote className="h-4 w-4" aria-hidden="true" />
          {submitting ? 'Memproses...' : 'Simpan Pembayaran'}
        </button>
      </form>
    </BottomSheet>
  );
};
