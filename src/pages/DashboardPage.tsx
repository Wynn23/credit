import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  Banknote,
  ChevronRight,
  Database,
  PackagePlus,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppData } from '../context/AppDataContext';
import type { EnrichedCredit, TabRoute } from '../types/models';
import {
  addMonthsClamped,
  formatCompactRupiah,
  formatDateID,
  formatMonthYearID,
  formatRupiah,
  getTodayISO,
} from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

interface DashboardPageProps {
  onNavigate: (tab: TabRoute) => void;
  onAddCustomer: () => void;
  onAddCredit: () => void;
  onRecordPayment: (creditId?: string, amount?: number) => void;
  onSelectCredit: (credit: EnrichedCredit) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onAddCustomer,
  onAddCredit,
  onRecordPayment,
  onSelectCredit,
}) => {
  const {
    customers,
    credits,
    payments,
    enrichedCredits,
    notifications,
    loadSampleData,
    showToast,
  } = useAppData();

  const today = getTodayISO();
  const currentMonthPrefix = today.slice(0, 7);

  const metrics = useMemo(() => {
    const totalCustomers = customers.length;
    const activeCustomers = new Set(
      enrichedCredits.filter((c) => c.remainingDebt > 0).map((c) => c.customerId),
    ).size;

    const totalReceivables = enrichedCredits.reduce((sum, c) => sum + c.remainingDebt, 0);
    const totalPrincipal = enrichedCredits.reduce((sum, c) => sum + c.principalAmount, 0);
    const totalCollected = enrichedCredits.reduce((sum, c) => sum + c.totalPaid, 0);
    const totalOverdue = enrichedCredits.reduce((sum, c) => sum + c.overdueAmount, 0);
    const overdueCount = enrichedCredits.filter((c) => c.status === 'overdue').length;

    const monthPayments = payments
      .filter((p) => p.paymentDate.startsWith(currentMonthPrefix))
      .reduce((sum, p) => sum + p.amount, 0);

    const totalAllPayments = payments.reduce((sum, p) => sum + p.amount, 0);
    const collectionRate =
      totalPrincipal > 0 ? Math.min(100, Math.round((totalCollected / totalPrincipal) * 100)) : 0;

    return {
      totalCustomers,
      activeCustomers,
      totalReceivables,
      totalPrincipal,
      totalOverdue,
      overdueCount,
      monthPayments,
      totalAllPayments,
      collectionRate,
    };
  }, [customers.length, enrichedCredits, payments, currentMonthPrefix]);

  const monthlyChartData = useMemo(() => {
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const mDate = addMonthsClamped(today, -i, 1);
      months.push(mDate.slice(0, 7));
    }

    return months.map((ym) => {
      const masuk = payments
        .filter((p) => p.paymentDate.startsWith(ym))
        .reduce((s, p) => s + p.amount, 0);
      const kreditBaru = credits
        .filter((c) => c.startDate.startsWith(ym))
        .reduce((s, c) => s + c.principalAmount, 0);
      return {
        month: formatMonthYearID(ym),
        masuk,
        kreditBaru,
      };
    });
  }, [payments, credits, today]);

  const urgentCredits = useMemo(() => {
    const ids = new Set(notifications.map((n) => n.creditId));
    return enrichedCredits.filter((c) => ids.has(c.id)).slice(0, 4);
  }, [enrichedCredits, notifications]);

  const recentPayments = useMemo(() => {
    const creditMap = new Map(enrichedCredits.map((c) => [c.id, c]));
    return payments.slice(0, 4).map((p) => ({
      ...p,
      credit: creditMap.get(p.id ? p.creditId : ''),
    }));
  }, [payments, enrichedCredits]);

  const handleLoadSample = async () => {
    await loadSampleData();
    showToast('Data simulasi berhasil dimuat ke SQLite.');
  };

  const hasData = customers.length > 0 || credits.length > 0;

  return (
    <div className="space-y-5">
      {/* Hero — total piutang */}
      <section aria-label="Ringkasan piutang" className="animate-rise">
        <div className="hero-aurora relative rounded-[28px] p-5">
          <div className="relative z-10">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-emerald-200 ring-1 ring-white/15">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">
                    Total Piutang
                  </p>
                  <p className="text-[11px] font-medium text-white/45">
                    {metrics.activeCustomers} pelanggan aktif menunggak
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 ring-1 ring-white/15">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                {metrics.collectionRate}% tertagih
              </span>
            </div>

            <p className="font-mono-num mt-4 text-[34px] font-extrabold leading-none tracking-tight text-white">
              {formatCompactRupiah(metrics.totalReceivables)}
            </p>
            <p className="font-mono-num mt-1.5 text-xs text-white/55">
              {formatRupiah(metrics.totalReceivables)}
            </p>

            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-300 via-emerald-400 to-cyan-300 shadow-[0_0_12px_rgba(52,211,153,0.8)]"
                style={{ width: `${Math.max(3, metrics.collectionRate)}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onRecordPayment()}
                className="android-press flex items-center justify-center gap-2 rounded-2xl bg-white/95 px-3 py-2.5 text-xs font-extrabold text-[#08261b] shadow-lg"
              >
                <Banknote className="h-4 w-4" aria-hidden="true" />
                Catat Bayar
              </button>
              <button
                type="button"
                onClick={() => onNavigate('credits')}
                className="android-press flex items-center justify-center gap-2 rounded-2xl bg-white/10 px-3 py-2.5 text-xs font-bold text-white ring-1 ring-white/15"
              >
                Lihat Kredit
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section aria-label="Aksi Cepat" className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onAddCustomer}
          className="android-press glass flex min-h-[62px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-[11px] font-bold text-[#E2E8F0]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
          </span>
          Pelanggan
        </button>
        <button
          type="button"
          onClick={onAddCredit}
          className="android-press glass flex min-h-[62px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-[11px] font-bold text-[#E2E8F0]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
            <PackagePlus className="h-4 w-4" aria-hidden="true" />
          </span>
          Kredit Baru
        </button>
        <button
          type="button"
          onClick={() => onRecordPayment()}
          className="android-press flex min-h-[62px] flex-col items-center justify-center gap-1.5 rounded-2xl gradient-primary px-2 py-3 text-[11px] font-extrabold"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/15 text-[#04140d]">
            <Banknote className="h-4 w-4" aria-hidden="true" />
          </span>
          Catat Bayar
        </button>
      </section>

      {/* KPI Cards */}
      <section aria-label="Ringkasan Keuangan" className="grid grid-cols-2 gap-3 stagger">
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="android-press glass rounded-3xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#94A3B8]">Bayar Bulan Ini</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
              <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <p className="font-mono-num mt-2.5 truncate text-lg font-extrabold text-emerald-300">
            {formatCompactRupiah(metrics.monthPayments)}
          </p>
          <p className="font-mono-num mt-0.5 truncate text-[11px] text-[#7C8AA3]">
            Total {formatCompactRupiah(metrics.totalAllPayments)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('credits')}
          className="android-press glass rounded-3xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#94A3B8]">Tunggakan</span>
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                metrics.totalOverdue > 0
                  ? 'bg-rose-500/15 text-rose-300'
                  : 'bg-emerald-500/15 text-emerald-300'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <p
            className={`font-mono-num mt-2.5 truncate text-lg font-extrabold ${
              metrics.totalOverdue > 0 ? 'text-rose-300' : 'text-[#F3F6FB]'
            }`}
          >
            {formatCompactRupiah(metrics.totalOverdue)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#7C8AA3]">
            {metrics.overdueCount > 0
              ? `${metrics.overdueCount} kredit terlambat`
              : 'Tidak ada tunggakan'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="android-press glass rounded-3xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#94A3B8]">Pelanggan</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <p className="font-mono-num mt-2.5 text-lg font-extrabold text-[#F3F6FB]">
            {metrics.totalCustomers}
          </p>
          <p className="mt-0.5 text-[11px] text-[#7C8AA3]">
            {metrics.activeCustomers} punya kredit aktif
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('more')}
          className="android-press glass rounded-3xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#94A3B8]">Tertagih</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <p className="font-mono-num mt-2.5 text-lg font-extrabold text-violet-200">
            {metrics.collectionRate}%
          </p>
          <p className="mt-0.5 text-[11px] text-[#7C8AA3]">Dari total pokok kredit</p>
        </button>
      </section>

      {/* Empty State Helper */}
      {!hasData && (
        <div className="glass rounded-3xl border border-dashed border-white/10 p-5 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
            <Database className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-2.5 text-sm font-bold text-[#F3F6FB]">
            Database Offline Siap Digunakan
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
            Mulai tambahkan pelanggan dan barang kredit Anda, atau muat data simulasi untuk
            mencoba seluruh fitur laporan dan pengingat.
          </p>
          <button
            type="button"
            onClick={handleLoadSample}
            className="android-press gradient-primary mt-4 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-extrabold"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Muat Data Simulasi
          </button>
        </div>
      )}

      {/* Cashflow Chart */}
      <section className="glass rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#F3F6FB]">Arus Kredit 6 Bulan</h2>
            <p className="text-[11px] text-[#7C8AA3]">Kredit baru vs pembayaran masuk</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#94A3B8]">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Masuk
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              Kredit
            </span>
          </div>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyChartData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}jt` : v >= 1000 ? `${Math.round(v / 1000)}rb` : String(v))}
                tick={{ fill: '#64748B', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{
                  backgroundColor: '#0A1120',
                  borderColor: 'rgba(255,255,255,0.1)',
                  borderRadius: '14px',
                  fontSize: '12px',
                  color: '#F3F6FB',
                }}
                formatter={(value, name) => [
                  formatRupiah(Number(value ?? 0)),
                  name === 'masuk' ? 'Pembayaran Masuk' : 'Kredit Baru',
                ]}
              />
              <Bar dataKey="kreditBaru" fill="#38BDF8" radius={[6, 6, 0, 0]} maxBarSize={18} />
              <Bar dataKey="masuk" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Urgent Due / Overdue Reminders */}
      {urgentCredits.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#F3F6FB]">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-rose-500/15 text-rose-300">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              </span>
              Perlu Perhatian
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('credits')}
              className="flex items-center gap-0.5 text-xs font-bold text-emerald-300"
            >
              Semua <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-2">
            {urgentCredits.map((credit) => {
              const nextInst = credit.installments.find((i) => i.remainingAmount > 0);
              const quickAmt =
                credit.overdueAmount > 0
                  ? credit.overdueAmount
                  : credit.paymentType === 'fixed' && nextInst
                    ? nextInst.remainingAmount
                    : credit.remainingDebt;

              return (
                <div
                  key={credit.id}
                  className="glass flex items-center justify-between gap-3 rounded-2xl p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCredit(credit)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-[#F3F6FB]">
                        {credit.customerName}
                      </span>
                      <StatusBadge
                        status={credit.status}
                        overdueDays={credit.overdueDays}
                        daysUntil={credit.daysUntilNextDue}
                      />
                    </div>
                    <p className="mt-1 truncate text-xs text-[#94A3B8]">
                      {credit.itemName} · Tempo {formatDateID(credit.nextDueDate)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRecordPayment(credit.id, quickAmt)}
                    className="android-press gradient-primary min-h-10 shrink-0 rounded-xl px-3.5 text-xs font-extrabold"
                  >
                    Bayar
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent Payments */}
      {recentPayments.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-[#F3F6FB]">Pembayaran Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="flex items-center gap-0.5 text-xs font-bold text-emerald-300"
            >
              Riwayat <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-2">
            {recentPayments.map((p) => (
              <div
                key={p.id}
                className="glass flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#F3F6FB]">
                    {p.credit?.customerName ?? 'Pelanggan'} — {p.credit?.itemName ?? 'Kredit'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    {formatDateID(p.paymentDate)} · {p.paymentMethod}
                  </p>
                </div>
                <span className="font-mono-num shrink-0 text-sm font-bold text-emerald-300">
                  +{formatRupiah(p.amount)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
