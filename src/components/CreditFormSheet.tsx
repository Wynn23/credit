import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, PackagePlus } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { successHaptic } from '../services/haptics';
import type { CreditRecord, PaymentType } from '../types/models';
import {
  addMonthsClamped,
  formatInputThousands,
  formatRupiah,
  getTodayISO,
  parseNumericInput,
} from '../utils/format';
import { BottomSheet } from './BottomSheet';

interface CreditFormSheetProps {
  open: boolean;
  initialCredit?: CreditRecord | null;
  lockedCustomerId?: string | null;
  onClose: () => void;
}

const CATEGORIES = ['Elektronik', 'Rumah Tangga', 'Kendaraan', 'Furnitur', 'Gadget', 'Lainnya'];

export const CreditFormSheet: React.FC<CreditFormSheetProps> = ({
  open,
  initialCredit,
  lockedCustomerId,
  onClose,
}) => {
  const { customers, saveCredit, showToast } = useAppData();

  const [customerId, setCustomerId] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('Elektronik');
  const [priceStr, setPriceStr] = useState('');
  const [marginStr, setMarginStr] = useState('');
  const [dpStr, setDpStr] = useState('');
  const [paymentType, setPaymentType] = useState<PaymentType>('fixed');
  const [tenorMonths, setTenorMonths] = useState(6);
  const [startDate, setStartDate] = useState(getTodayISO());
  const [firstDueDate, setFirstDueDate] = useState(addMonthsClamped(getTodayISO(), 1));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialCredit) {
      setCustomerId(initialCredit.customerId);
      setItemName(initialCredit.itemName);
      setItemCategory(initialCredit.itemCategory || 'Lainnya');
      setPriceStr(formatInputThousands(initialCredit.itemPrice));
      setMarginStr(initialCredit.marginAmount ? formatInputThousands(initialCredit.marginAmount) : '');
      setDpStr(initialCredit.downPayment ? formatInputThousands(initialCredit.downPayment) : '');
      setPaymentType(initialCredit.paymentType);
      setTenorMonths(initialCredit.tenorMonths || 1);
      setStartDate(initialCredit.startDate);
      setFirstDueDate(initialCredit.firstDueDate);
      setNotes(initialCredit.notes);
    } else {
      const today = getTodayISO();
      setCustomerId(lockedCustomerId || customers[0]?.id || '');
      setItemName('');
      setItemCategory('Elektronik');
      setPriceStr('');
      setMarginStr('');
      setDpStr('');
      setPaymentType('fixed');
      setTenorMonths(6);
      setStartDate(today);
      setFirstDueDate(addMonthsClamped(today, 1));
      setNotes('');
    }
    setError('');
  }, [open, initialCredit, lockedCustomerId, customers]);

  const itemPrice = parseNumericInput(priceStr);
  const marginAmount = parseNumericInput(marginStr);
  const downPayment = parseNumericInput(dpStr);

  const summary = useMemo(() => {
    const totalPrice = itemPrice + marginAmount;
    const effectiveDp = Math.min(totalPrice, downPayment);
    const principal = Math.max(0, totalPrice - effectiveDp);
    const installment =
      paymentType === 'fixed' ? Math.round(principal / Math.max(1, tenorMonths)) : 0;
    return { totalPrice, effectiveDp, principal, installment };
  }, [itemPrice, marginAmount, downPayment, paymentType, tenorMonths]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      setError('Pilih pelanggan terlebih dahulu.');
      return;
    }
    if (!itemName.trim()) {
      setError('Nama barang atau keperluan kredit wajib diisi.');
      return;
    }
    if (itemPrice <= 0) {
      setError('Harga barang harus lebih dari Rp 0.');
      return;
    }
    if (downPayment > itemPrice + marginAmount) {
      setError('DP tidak boleh melebihi total harga kredit.');
      return;
    }
    if (paymentType === 'fixed' && tenorMonths < 1) {
      setError('Tenor cicilan minimal 1 bulan.');
      return;
    }

    setSubmitting(true);
    try {
      await saveCredit({
        id: initialCredit?.id,
        customerId,
        itemName,
        itemCategory,
        itemPrice,
        marginAmount,
        downPayment,
        paymentType,
        tenorMonths: paymentType === 'fixed' ? tenorMonths : 1,
        startDate,
        firstDueDate,
        notes,
      });
      await successHaptic();
      showToast(initialCredit ? 'Data kredit diperbarui.' : 'Kredit baru berhasil dicatat.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data kredit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initialCredit ? 'Edit Data Kredit' : 'Tambah Kredit Baru'}
      subtitle="Atur barang, harga, DP, tenor, dan skema cicilan"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="cred-customer" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Pelanggan <span className="text-rose-400">*</span>
          </label>
          <select
            id="cred-customer"
            value={customerId}
            disabled={Boolean(lockedCustomerId) || Boolean(initialCredit)}
            onChange={(e) => setCustomerId(e.target.value)}
            className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none disabled:opacity-70"
          >
            {customers.length === 0 && <option value="">Belum ada pelanggan</option>}
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.phone ? `(${c.phone})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="cred-item" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Nama Barang / Kredit <span className="text-rose-400">*</span>
            </label>
            <input
              id="cred-item"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Contoh: Kulkas 2 Pintu"
              className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cred-cat" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Kategori
            </label>
            <select
              id="cred-cat"
              value={itemCategory}
              onChange={(e) => setItemCategory(e.target.value)}
              className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="cred-price" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Harga Barang (Rp) <span className="text-rose-400">*</span>
            </label>
            <input
              id="cred-price"
              type="text"
              inputMode="numeric"
              value={priceStr}
              onChange={(e) => setPriceStr(formatInputThousands(e.target.value))}
              placeholder="5.000.000"
              className="font-mono-num min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cred-margin" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Margin / Jasa (Rp)
            </label>
            <input
              id="cred-margin"
              type="text"
              inputMode="numeric"
              value={marginStr}
              onChange={(e) => setMarginStr(formatInputThousands(e.target.value))}
              placeholder="0"
              className="font-mono-num min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cred-dp" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Uang Muka / DP (Rp)
          </label>
          <input
            id="cred-dp"
            type="text"
            inputMode="numeric"
            value={dpStr}
            onChange={(e) => setDpStr(formatInputThousands(e.target.value))}
            placeholder="0"
            className="font-mono-num min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">Skema Pembayaran</span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPaymentType('fixed')}
              className={`android-press min-h-12 rounded-2xl border px-3 text-left transition-colors ${
                paymentType === 'fixed'
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/8 bg-black/30 text-[#94A3B8]'
              }`}
            >
              <div className="text-sm font-bold">Cicilan Tetap</div>
              <div className="text-[11px] opacity-80">Nominal & jadwal rutin</div>
            </button>
            <button
              type="button"
              onClick={() => setPaymentType('flexible')}
              className={`android-press min-h-12 rounded-2xl border px-3 text-left transition-colors ${
                paymentType === 'flexible'
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/8 bg-black/30 text-[#94A3B8]'
              }`}
            >
              <div className="text-sm font-bold">Fleksibel</div>
              <div className="text-[11px] opacity-80">Bayar nominal bebas</div>
            </button>
          </div>
        </div>

        {paymentType === 'fixed' && (
          <div>
            <label htmlFor="cred-tenor" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Tenor (Bulan)
            </label>
            <div className="flex flex-wrap gap-2">
              {[3, 6, 9, 12, 18, 24].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTenorMonths(t)}
                  className={`android-press min-h-10 rounded-xl border px-3 text-xs font-bold ${
                    tenorMonths === t
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                      : 'border-white/8 bg-black/30 text-[#94A3B8]'
                  }`}
                >
                  {t} bln
                </button>
              ))}
              <input
                id="cred-tenor"
                type="number"
                min={1}
                max={120}
                value={tenorMonths}
                onChange={(e) => setTenorMonths(Math.max(1, Number(e.target.value) || 1))}
                className="font-mono-num min-h-10 w-20 rounded-xl border border-white/8 bg-black/30 px-3 text-center text-sm text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none"
                aria-label="Tenor custom dalam bulan"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="cred-start" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              Tanggal Mulai
            </label>
            <input
              id="cred-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-3.5 text-sm text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cred-due" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
              {paymentType === 'fixed' ? 'Jatuh Tempo Pertama' : 'Target Jatuh Tempo'}
            </label>
            <input
              id="cred-due"
              type="date"
              value={firstDueDate}
              onChange={(e) => setFirstDueDate(e.target.value)}
              className="min-h-12 w-full rounded-2xl border border-white/8 bg-black/30 px-3.5 text-sm text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-white/8 bg-white/[0.05] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#94A3B8]">
            <Calculator className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Ringkasan Perhitungan Kredit
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Total Harga Kredit</span>
              <span className="font-mono-num font-semibold text-[#F3F6FB]">
                {formatRupiah(summary.totalPrice)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Pokok Utang (Total - DP)</span>
              <span className="font-mono-num font-bold text-emerald-300">
                {formatRupiah(summary.principal)}
              </span>
            </div>
            {paymentType === 'fixed' && (
              <div className="flex justify-between border-t border-white/8 pt-1.5">
                <span className="text-[#94A3B8]">Estimasi Cicilan / Bulan</span>
                <span className="font-mono-num font-bold text-[#F3F6FB]">
                  {formatRupiah(summary.installment)} × {tenorMonths}
                </span>
              </div>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="cred-notes" className="mb-1.5 block text-xs font-semibold text-[#94A3B8]">
            Catatan Kredit
          </label>
          <textarea
            id="cred-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Serial number, kondisi barang, kesepakatan khusus..."
            className="w-full rounded-2xl border border-white/8 bg-black/30 px-4 py-3 text-sm text-[#F3F6FB] placeholder-[#6B7A92] focus:border-emerald-400/60 focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || customers.length === 0}
          className="android-press flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl gradient-primary px-5 text-sm font-extrabold disabled:opacity-50"
        >
          <PackagePlus className="h-4 w-4" aria-hidden="true" />
          {submitting ? 'Menyimpan...' : initialCredit ? 'Perbarui Kredit' : 'Simpan Kredit'}
        </button>
      </form>
    </BottomSheet>
  );
};
