import React, { useMemo, useState } from 'react';
import { Banknote, ReceiptText, Search, Trash2 } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { warningHaptic } from '../services/haptics';
import type { EnrichedCredit, PaymentMethod } from '../types/models';
import { formatDateID, formatRupiah } from '../utils/format';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface HistoryPageProps {
  onRecordPayment: () => void;
  onSelectCredit: (credit: EnrichedCredit) => void;
}

type MethodFilter = 'Semua' | PaymentMethod;

export const HistoryPage: React.FC<HistoryPageProps> = ({
  onRecordPayment,
  onSelectCredit,
}) => {
  const { payments, enrichedCredits, removePayment, showToast } = useAppData();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('Semua');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const creditMap = useMemo(
    () => new Map(enrichedCredits.map((c) => [c.id, c])),
    [enrichedCredits],
  );

  const hasActiveCredits = useMemo(
    () => enrichedCredits.some((c) => c.remainingDebt > 0),
    [enrichedCredits],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== 'Semua' && p.paymentMethod !== methodFilter) return false;
      const cr = creditMap.get(p.creditId);
      if (!q) return true;
      return (
        (cr?.customerName ?? '').toLowerCase().includes(q) ||
        (cr?.itemName ?? '').toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        p.paymentMethod.toLowerCase().includes(q)
      );
    });
  }, [payments, methodFilter, search, creditMap]);

  const totalFiltered = useMemo(
    () => filtered.reduce((sum, p) => sum + p.amount, 0),
    [filtered],
  );

  const handleConfirmDelete = async () => {
    if (!deleteId) return;
    await removePayment(deleteId);
    await warningHaptic();
    showToast('Transaksi pembayaran dihapus & sisa utang diperbarui.', 'info');
    setDeleteId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2.5">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7A92]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pelanggan, barang, catatan…"
            aria-label="Cari riwayat transaksi"
            className="ring-focus min-h-12 w-full rounded-2xl border border-white/8 bg-white/[0.04] pl-10 pr-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] backdrop-blur-md transition-colors focus:border-emerald-400/60 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={onRecordPayment}
          disabled={!hasActiveCredits}
          className="android-press gradient-primary flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-40"
        >
          <Banknote className="h-4 w-4" aria-hidden="true" />
          <span>Bayar</span>
        </button>
      </div>

      {/* Method Chips */}
      <div className="flex flex-wrap gap-2">
        {(['Semua', 'Tunai', 'Transfer', 'QRIS', 'E-Wallet'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMethodFilter(m)}
            className={`android-press min-h-9 rounded-full border px-3.5 text-xs font-bold transition-all duration-200 ${
              methodFilter === m
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 shadow-[0_0_18px_-8px_rgba(52,211,153,0.9)]'
                : 'border-white/8 bg-white/[0.03] text-[#94A3B8]'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Summary Banner */}
      <div className="hero-aurora flex items-center justify-between overflow-hidden rounded-[26px] px-4 py-4">
        <div className="relative z-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">
            Total Tercatat · {filtered.length} transaksi
          </p>
          <p className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-200">
            {formatRupiah(totalFiltered)}
          </p>
        </div>
        <div className="relative z-10 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/15">
          <ReceiptText className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass rounded-3xl border border-dashed border-white/10 px-5 py-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.04] text-[#6B7A92]">
            <ReceiptText className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-sm font-bold text-[#F3F6FB]">Belum Ada Transaksi</p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Pembayaran cicilan atau pelunasan yang dicatat akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 stagger">
          {filtered.map((p) => {
            const cr = creditMap.get(p.creditId);
            return (
              <div
                key={p.id}
                className="glass flex items-center justify-between gap-3 rounded-3xl p-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (cr) onSelectCredit(cr);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold text-[#F3F6FB]">
                      {cr?.customerName ?? 'Pelanggan'}
                    </span>
                    <span className="shrink-0 rounded-lg bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[#94A3B8]">
                      {p.paymentMethod}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#C4CFDF]">
                    {cr?.itemName ?? 'Kredit'}
                    {p.installmentNumber ? ` · Angsuran #${p.installmentNumber}` : ''}
                  </p>
                  <p className="mt-1 text-[11px] text-[#94A3B8]">
                    {formatDateID(p.paymentDate)}
                    {p.notes ? ` · ${p.notes}` : ''}
                  </p>
                </button>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono-num text-sm font-extrabold text-emerald-300">
                    +{formatRupiah(p.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeleteId(p.id)}
                    aria-label="Hapus riwayat pembayaran"
                    className="android-press flex h-10 w-10 items-center justify-center rounded-xl text-[#94A3B8] transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Hapus Transaksi Pembayaran?"
        description="Nominal pembayaran ini akan dihapus dari SQLite dan sisa utang kredit terkait akan bertambah kembali."
        confirmLabel="Hapus"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
