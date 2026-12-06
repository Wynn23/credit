import React, { useMemo, useState } from 'react';
import { ChevronRight, Phone, Plus, Search, Users } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { EnrichedCustomer } from '../types/models';
import { formatRupiah } from '../utils/format';

interface CustomersPageProps {
  onAddCustomer: () => void;
  onSelectCustomer: (customer: EnrichedCustomer) => void;
}

type CustomerFilter = 'all' | 'has_debt' | 'overdue';

export const CustomersPage: React.FC<CustomersPageProps> = ({
  onAddCustomer,
  onSelectCustomer,
}) => {
  const { enrichedCustomers } = useAppData();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CustomerFilter>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCustomers.filter((c) => {
      if (filter === 'has_debt' && c.totalRemainingDebt <= 0) return false;
      if (filter === 'overdue' && c.overdueCreditsCount === 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
      );
    });
  }, [enrichedCustomers, search, filter]);

  const totalDebt = useMemo(
    () => enrichedCustomers.reduce((s, c) => s + c.totalRemainingDebt, 0),
    [enrichedCustomers],
  );

  return (
    <div className="space-y-4">
      {/* Header stat */}
      <div className="hero-aurora relative overflow-hidden rounded-[26px] px-4 py-4">
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">
              Total Pelanggan
            </p>
            <p className="font-mono-num mt-1 text-2xl font-extrabold text-white">
              {enrichedCustomers.length}
            </p>
            <p className="mt-0.5 text-[11px] text-white/50">Total piutang berjalan</p>
          </div>
          <div className="text-right">
            <p className="font-mono-num text-base font-extrabold text-emerald-200">
              {formatRupiah(totalDebt)}
            </p>
            <div className="mt-2 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/15">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      {/* Search + Add */}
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
            placeholder="Cari nama, HP, atau alamat…"
            aria-label="Cari pelanggan"
            className="ring-focus min-h-12 w-full rounded-2xl border border-white/8 bg-white/[0.04] pl-10 pr-4 text-sm text-[#F3F6FB] placeholder-[#6B7A92] backdrop-blur-md transition-colors focus:border-emerald-400/60 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={onAddCustomer}
          aria-label="Tambah pelanggan baru"
          className="android-press gradient-primary flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Baru</span>
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'all', label: `Semua (${enrichedCustomers.length})` },
            {
              key: 'has_debt',
              label: `Ada Piutang (${enrichedCustomers.filter((c) => c.totalRemainingDebt > 0).length})`,
            },
            {
              key: 'overdue',
              label: `Menunggak (${enrichedCustomers.filter((c) => c.overdueCreditsCount > 0).length})`,
            },
          ] as const
        ).map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => setFilter(chip.key)}
            className={`android-press min-h-9 rounded-full border px-3.5 text-xs font-bold transition-all duration-200 ${
              filter === chip.key
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 shadow-[0_0_18px_-8px_rgba(52,211,153,0.9)]'
                : 'border-white/8 bg-white/[0.03] text-[#94A3B8]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="glass rounded-3xl border border-dashed border-white/10 px-5 py-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.04] text-[#6B7A92]">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-sm font-bold text-[#F3F6FB]">
            {enrichedCustomers.length === 0 ? 'Belum Ada Pelanggan' : 'Tidak Ditemukan'}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {enrichedCustomers.length === 0
              ? 'Tambahkan pelanggan pertama untuk mulai mencatat kredit.'
              : 'Coba ubah kata kunci pencarian atau filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 stagger">
          {filtered.map((customer) => (
            <button
              key={customer.id}
              type="button"
              onClick={() => onSelectCustomer(customer)}
              className="android-press glass flex w-full items-center justify-between gap-3 rounded-3xl p-4 text-left"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400/25 to-cyan-400/10 text-sm font-extrabold text-emerald-200 ring-1 ring-white/10">
                  {customer.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-bold text-[#F3F6FB]">
                      {customer.name}
                    </h3>
                    {customer.overdueCreditsCount > 0 && (
                      <span className="shrink-0 rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 ring-1 ring-rose-500/25">
                        {customer.overdueCreditsCount} telat
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[#7C8AA3]">
                    {customer.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        {customer.phone}
                      </span>
                    )}
                    <span>· {customer.creditsCount} kredit</span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <div className="text-right">
                  <p className="text-[10px] text-[#7C8AA3]">Sisa Utang</p>
                  <p
                    className={`font-mono-num text-xs font-bold ${
                      customer.totalRemainingDebt > 0 ? 'text-[#F3F6FB]' : 'text-emerald-300'
                    }`}
                  >
                    {formatRupiah(customer.totalRemainingDebt)}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-[#6B7A92]" aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
