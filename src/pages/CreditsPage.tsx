import React, { useMemo, useState } from 'react';
import { Banknote, PackagePlus, Search, ShoppingBag, Wallet } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { CreditStatus, EnrichedCredit } from '../types/models';
import { formatDateID, formatRupiah } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

interface CreditsPageProps {
  onAddCredit: () => void;
  onSelectCredit: (credit: EnrichedCredit) => void;
  onPayCredit: (creditId: string, amount?: number) => void;
}

type CreditFilter = 'all' | CreditStatus;

export const CreditsPage: React.FC<CreditsPageProps> = ({
  onAddCredit,
  onSelectCredit,
  onPayCredit,
}) => {
  const { enrichedCredits, customers } = useAppData();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CreditFilter>('all');

  const counts = useMemo(() => {
    return {
      all: enrichedCredits.length,
      overdue: enrichedCredits.filter((c) => c.status === 'overdue').length,
      due_soon: enrichedCredits.filter((c) => c.status === 'due_soon').length,
      active: enrichedCredits.filter((c) => c.status === 'active').length,
      paid: enrichedCredits.filter((c) => c.status === 'paid').length,
    };
  }, [enrichedCredits]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCredits.filter((c) => {
      if (filter !== 'all' && c.status !== filter) return false;
      if (!q) return true;
      return (
        c.itemName.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.itemCategory.toLowerCase().includes(q)
      );
    });
  }, [enrichedCredits, search, filter]);

  const totalRemaining = useMemo(
    () => enrichedCredits.reduce((s, c) => s + c.remainingDebt, 0),
    [enrichedCredits],
  );

  return (
    <div className="space-y-4">
      {/* Header stat */}
      <div className="hero-aurora relative overflow-hidden rounded-[26px] px-4 py-4">
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">
              {counts.all} Kredit Tercatat
            </p>
            <p className="font-mono-num mt-1 text-2xl font-extrabold text-white">
              {formatRupiah(totalRemaining)}
            </p>
            <p className="mt-0.5 text-[11px] text-white/50">Sisa piutang berjalan</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/15">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            {counts.overdue > 0 && (
              <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200 ring-1 ring-rose-400/30">
                {counts.overdue} menunggak
              </span>
            )}
          </div>
        </div>
      </div>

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
            placeholder="Cari barang atau pelanggan…"
            aria-label="Cari kredit"
            className="ring-focus min-h-12 w-full rounded-2xl border border-white/8 bg-white/[0.04] pl-10 pr-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] backdrop-blur-md transition-colors focus:border-emerald-400/60 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={onAddCredit}
          disabled={customers.length === 0}
          className="android-press gradient-primary flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-40"
        >
          <PackagePlus className="h-4 w-4" aria-hidden="true" />
          <span>Kredit</span>
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'all', label: `Semua (${counts.all})` },
            { key: 'overdue', label: `Menunggak (${counts.overdue})` },
            { key: 'due_soon', label: `Jatuh Tempo (${counts.due_soon})` },
            { key: 'active', label: `Aktif (${counts.active})` },
            { key: 'paid', label: `Lunas (${counts.paid})` },
          ] as const
        ).map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => setFilter(chip.key)}
            className={`android-press min-h-9 rounded-full border px-3 text-xs font-bold transition-all duration-200 ${
              filter === chip.key
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 shadow-[0_0_18px_-8px_rgba(52,211,153,0.9)]'
                : 'border-white/8 bg-white/[0.03] text-[#94A3B8]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="glass rounded-3xl border border-dashed border-white/10 px-5 py-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.04] text-[#6B7A92]">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-sm font-bold text-[#F3F6FB]">
            {customers.length === 0
              ? 'Tambahkan Pelanggan Terlebih Dahulu'
              : enrichedCredits.length === 0
                ? 'Belum Ada Barang Kredit'
                : 'Tidak Ada Kredit yang Cocok'}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {customers.length === 0
              ? 'Buka tab Pelanggan untuk menambahkan data pelanggan sebelum mencatat kredit.'
              : 'Gunakan tombol + Kredit untuk mencatat transaksi barang kredit baru.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3 stagger">
          {filtered.map((credit) => (
            <div key={credit.id} className="glass rounded-[26px] p-4">
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelectCredit(credit)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCredit(credit);
                  }
                }}
                className="cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[#F3F6FB]">
                      {credit.itemName}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                      {credit.customerName} ·{' '}
                      {credit.paymentType === 'fixed'
                        ? `Tetap ${credit.paidInstallmentsCount}/${credit.tenorMonths} bln`
                        : 'Fleksibel'}
                    </p>
                  </div>
                  <StatusBadge
                    status={credit.status}
                    overdueDays={credit.overdueDays}
                    daysUntil={credit.daysUntilNextDue}
                  />
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-2xl border border-white/5 bg-black/25 p-3 text-xs">
                  <div>
                    <span className="text-[10px] text-[#7C8AA3]">Pokok Utang</span>
                    <p className="font-mono-num mt-0.5 font-semibold text-[#C4CFDF]">
                      {formatRupiah(credit.principalAmount)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7C8AA3]">Terbayar</span>
                    <p className="font-mono-num mt-0.5 font-semibold text-emerald-300">
                      {formatRupiah(credit.totalPaid)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[#7C8AA3]">Sisa Utang</span>
                    <p className="font-mono-num mt-0.5 font-bold text-[#F3F6FB]">
                      {formatRupiah(credit.remainingDebt)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/40">
                    <div
                      className={`h-full rounded-full ${
                        credit.status === 'overdue'
                          ? 'bg-gradient-to-r from-rose-500 to-rose-400'
                          : 'bg-gradient-to-r from-emerald-400 to-cyan-300'
                      }`}
                      style={{ width: `${credit.progressPercent}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-[#94A3B8]">
                    {credit.progressPercent}%
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/6 pt-3">
                <span className="text-[11px] text-[#94A3B8]">
                  {credit.status === 'paid'
                    ? 'Lunas sepenuhnya'
                    : `Jatuh tempo: ${formatDateID(credit.nextDueDate)}`}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCredit(credit)}
                    className="android-press min-h-9 rounded-xl border border-white/8 bg-white/[0.04] px-3 text-xs font-semibold text-[#C4CFDF]"
                  >
                    Detail
                  </button>
                  {credit.remainingDebt > 0 && (
                    <button
                      type="button"
                      onClick={() => onPayCredit(credit.id)}
                      className="android-press gradient-primary inline-flex min-h-9 items-center gap-1 rounded-xl px-3 text-xs font-extrabold"
                    >
                      <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
                      Bayar
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
