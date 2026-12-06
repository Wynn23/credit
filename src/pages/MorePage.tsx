import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Database,
  Download,
  FileSpreadsheet,
  PieChart as PieChartIcon,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppData } from '../context/AppDataContext';
import { exportDatabaseBackupFile, exportReceivablesCsv } from '../services/backup';
import { successHaptic, warningHaptic } from '../services/haptics';
import { requestNotificationPermission } from '../services/notifications';
import type { BackupPayload } from '../types/models';
import {
  addMonthsClamped,
  formatCompactRupiah,
  formatMonthYearID,
  formatRupiah,
  getTodayISO,
} from '../utils/format';
import { ConfirmDialog } from '../components/ConfirmDialog';

const CHART_TOOLTIP = {
  backgroundColor: '#0A1120',
  borderColor: 'rgba(255,255,255,0.1)',
  borderRadius: '14px',
  fontSize: '12px',
  color: '#F3F6FB',
} as const;

export const MorePage: React.FC = () => {
  const {
    enrichedCredits,
    enrichedCustomers,
    payments,
    settings,
    updateSettings,
    exportBackup,
    restoreBackup,
    clearAllData,
    loadSampleData,
    showToast,
  } = useAppData();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const today = getTodayISO();

  const reportSummary = useMemo(() => {
    const totalPrincipal = enrichedCredits.reduce((s, c) => s + c.principalAmount, 0);
    const totalPaid = enrichedCredits.reduce((s, c) => s + c.totalPaid, 0);
    const totalRemaining = enrichedCredits.reduce((s, c) => s + c.remainingDebt, 0);
    const totalOverdue = enrichedCredits.reduce((s, c) => s + c.overdueAmount, 0);
    const collectionRate =
      totalPrincipal > 0 ? Math.round((totalPaid / totalPrincipal) * 100) : 0;

    return { totalPrincipal, totalPaid, totalRemaining, totalOverdue, collectionRate };
  }, [enrichedCredits]);

  const statusPieData = useMemo(() => {
    const active = enrichedCredits.filter((c) => c.status === 'active').length;
    const dueSoon = enrichedCredits.filter((c) => c.status === 'due_soon').length;
    const overdue = enrichedCredits.filter((c) => c.status === 'overdue').length;
    const paid = enrichedCredits.filter((c) => c.status === 'paid').length;
    return [
      { name: 'Aktif', value: active, color: '#38BDF8' },
      { name: 'Jatuh Tempo', value: dueSoon, color: '#F59E0B' },
      { name: 'Menunggak', value: overdue, color: '#F43F5E' },
      { name: 'Lunas', value: paid, color: '#10B981' },
    ].filter((d) => d.value > 0);
  }, [enrichedCredits]);

  const paymentTrendData = useMemo(() => {
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      months.push(addMonthsClamped(today, -i, 1).slice(0, 7));
    }
    return months.map((ym) => ({
      month: formatMonthYearID(ym),
      pembayaran: payments
        .filter((p) => p.paymentDate.startsWith(ym))
        .reduce((s, p) => s + p.amount, 0),
    }));
  }, [payments, today]);

  const topDebtors = useMemo(() => {
    return enrichedCustomers
      .filter((c) => c.totalRemainingDebt > 0)
      .slice()
      .sort((a, b) => b.totalRemainingDebt - a.totalRemainingDebt)
      .slice(0, 5);
  }, [enrichedCustomers]);

  const handleToggleNotifications = async () => {
    const nextEnabled = !settings.notificationsEnabled;
    if (nextEnabled) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        showToast('Izin notifikasi ditolak di perangkat.', 'error');
      }
    }
    await updateSettings({ ...settings, notificationsEnabled: nextEnabled });
    showToast(
      nextEnabled ? 'Pengingat jatuh tempo diaktifkan.' : 'Pengingat jatuh tempo dimatikan.',
    );
  };

  const handleExportBackup = async () => {
    setBusyAction('backup');
    try {
      const payload = await exportBackup();
      const res = await exportDatabaseBackupFile(payload);
      await successHaptic();
      showToast(
        res.shared
          ? 'File backup siap dibagikan / disimpan.'
          : `Backup disimpan: ${res.savedPath}`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat backup.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportCsv = async () => {
    setBusyAction('csv');
    try {
      const res = await exportReceivablesCsv(enrichedCredits);
      await successHaptic();
      showToast(
        res.shared ? 'Laporan CSV siap dibagikan.' : `Laporan CSV disimpan: ${res.savedPath}`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal ekspor CSV.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (
        !parsed ||
        parsed.app !== 'Credit Manager' ||
        !Array.isArray(parsed.customers) ||
        !Array.isArray(parsed.credits) ||
        !Array.isArray(parsed.payments)
      ) {
        throw new Error('File bukan backup Credit Manager yang valid.');
      }
      setPendingRestore(parsed);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membaca file backup JSON.',
        'error',
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setBusyAction('restore');
    try {
      await restoreBackup(pendingRestore);
      await successHaptic();
      showToast('Database berhasil di-restore dari file backup.');
      setPendingRestore(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal restore database.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmClear = async () => {
    await clearAllData();
    await warningHaptic();
    showToast('Seluruh data SQLite telah dikosongkan.', 'info');
    setConfirmClear(false);
  };

  const handleLoadSample = async () => {
    await loadSampleData();
    await successHaptic();
    showToast('Data simulasi berhasil dimuat.');
  };

  return (
    <div className="space-y-5">
      {/* Hero summary */}
      <section className="hero-aurora relative overflow-hidden rounded-[26px] p-4">
        <div className="relative z-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">
            Kinerja Penagihan
          </p>
          <div className="mt-1 flex items-end justify-between">
            <p className="font-mono-num text-3xl font-extrabold text-white">
              {reportSummary.collectionRate}%
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 ring-1 ring-white/15">
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
              {formatCompactRupiah(reportSummary.totalPaid)} terkumpul
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-300 via-emerald-400 to-cyan-300 shadow-[0_0_12px_rgba(52,211,153,0.8)]"
              style={{ width: `${Math.max(2, Math.min(100, reportSummary.collectionRate))}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-white/50">
            Portofolio pokok {formatRupiah(reportSummary.totalPrincipal)}
          </p>
        </div>
      </section>

      {/* Financial Report Section */}
      <section className="glass rounded-3xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <PieChartIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold text-[#F3F6FB]">Laporan Piutang</h2>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={busyAction !== null || enrichedCredits.length === 0}
            className="android-press inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/8 bg-white/[0.04] px-3 text-xs font-semibold text-[#F3F6FB] disabled:opacity-40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            Ekspor CSV
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-white/5 bg-black/25 p-3">
            <span className="text-[11px] text-[#7C8AA3]">Total Pokok Kredit</span>
            <p className="font-mono-num mt-1 text-sm font-bold text-[#F3F6FB]">
              {formatRupiah(reportSummary.totalPrincipal)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/5 bg-black/25 p-3">
            <span className="text-[11px] text-[#7C8AA3]">Rasio Tertagih</span>
            <p className="font-mono-num mt-1 text-sm font-bold text-emerald-300">
              {reportSummary.collectionRate}%
            </p>
          </div>
          <div className="rounded-2xl border border-white/5 bg-black/25 p-3">
            <span className="text-[11px] text-[#7C8AA3]">Sisa Piutang</span>
            <p className="font-mono-num mt-1 text-sm font-bold text-sky-300">
              {formatRupiah(reportSummary.totalRemaining)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/5 bg-black/25 p-3">
            <span className="text-[11px] text-[#7C8AA3]">Total Tunggakan</span>
            <p className="font-mono-num mt-1 text-sm font-bold text-rose-300">
              {formatRupiah(reportSummary.totalOverdue)}
            </p>
          </div>
        </div>

        {/* Payment Trend Area Chart */}
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-[#94A3B8]">Tren Pembayaran Masuk</p>
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={paymentTrendData} margin={{ top: 4, right: 6, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) =>
                    v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}jt` : v >= 1000 ? `${Math.round(v / 1000)}rb` : String(v)
                  }
                  tick={{ fill: '#64748B', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP}
                  formatter={(val) => [formatRupiah(Number(val ?? 0)), 'Pembayaran Masuk']}
                />
                <Area
                  type="monotone"
                  dataKey="pembayaran"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fill="url(#emeraldGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Status Composition Donut */}
        {statusPieData.length > 0 && (
          <div className="mt-4 border-t border-white/6 pt-4">
            <p className="mb-2 text-xs font-semibold text-[#94A3B8]">Komposisi Status Kredit</p>
            <div className="flex items-center gap-4">
              <div className="h-32 w-32 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={32}
                      outerRadius={54}
                      paddingAngle={3}
                    >
                      {statusPieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-1.5">
                {statusPieData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[#C4CFDF]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono-num font-bold text-[#F3F6FB]">
                      {item.value} kredit
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Top Debtors */}
        {topDebtors.length > 0 && (
          <div className="mt-4 border-t border-white/6 pt-4">
            <p className="mb-2 text-xs font-semibold text-[#94A3B8]">
              Piutang Terbesar per Pelanggan
            </p>
            <div className="space-y-2">
              {topDebtors.map((c, idx) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl border border-white/5 bg-black/25 px-3.5 py-2.5 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/[0.06] text-[10px] font-bold text-[#94A3B8]">
                      {idx + 1}
                    </span>
                    <span className="truncate font-semibold text-[#F3F6FB]">{c.name}</span>
                  </span>
                  <span className="font-mono-num shrink-0 font-bold text-amber-300">
                    {formatRupiah(c.totalRemainingDebt)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Reminder Settings */}
      <section className="glass rounded-3xl p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
            <Bell className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-bold text-[#F3F6FB]">Pengingat Offline</h2>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#F3F6FB]">Pengingat Jatuh Tempo</p>
              <p className="text-[11px] text-[#94A3B8]">
                Notifikasi lokal Android sebelum & saat jatuh tempo
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.notificationsEnabled}
              onClick={handleToggleNotifications}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
                settings.notificationsEnabled ? 'bg-emerald-500' : 'bg-white/15'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                  settings.notificationsEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="set-days"
                className="mb-1 block text-[11px] font-semibold text-[#94A3B8]"
              >
                Ingatkan Sebelum (Hari)
              </label>
              <select
                id="set-days"
                value={settings.reminderDaysBefore}
                onChange={(e) =>
                  updateSettings({
                    ...settings,
                    reminderDaysBefore: Number(e.target.value),
                  })
                }
                className="ring-focus min-h-11 w-full rounded-2xl border border-white/8 bg-black/30 px-3 text-xs text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none"
              >
                <option value={1}>H-1 (1 hari sebelum)</option>
                <option value={3}>H-3 (3 hari sebelum)</option>
                <option value={5}>H-5 (5 hari sebelum)</option>
                <option value={7}>H-7 (7 hari sebelum)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="set-hour"
                className="mb-1 block text-[11px] font-semibold text-[#94A3B8]"
              >
                Jam Pengingat
              </label>
              <select
                id="set-hour"
                value={settings.reminderHour}
                onChange={(e) =>
                  updateSettings({
                    ...settings,
                    reminderHour: Number(e.target.value),
                  })
                }
                className="ring-focus min-h-11 w-full rounded-2xl border border-white/8 bg-black/30 px-3 text-xs text-[#F3F6FB] focus:border-emerald-400/60 focus:outline-none"
              >
                {[7, 8, 9, 10, 12, 15, 18, 20].map((hr) => (
                  <option key={hr} value={hr}>
                    {String(hr).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Backup & Restore SQLite */}
      <section className="glass rounded-3xl p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
            <Database className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-bold text-[#F3F6FB]">Backup & Restore</h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
          Semua data tersimpan permanen di SQLite lokal perangkat. Ekspor file backup JSON secara
          berkala agar data aman saat ganti HP.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            disabled={busyAction !== null}
            className="android-press gradient-primary flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 text-xs font-extrabold disabled:opacity-40"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Backup JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busyAction !== null}
            className="android-press flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/8 bg-white/[0.04] px-3 text-xs font-bold text-[#F3F6FB] disabled:opacity-40"
          >
            <Upload className="h-4 w-4 text-sky-300" aria-hidden="true" />
            Restore JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChosen}
            className="hidden"
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-white/6 pt-3">
          <button
            type="button"
            onClick={handleLoadSample}
            className="android-press flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/8 bg-black/25 px-3 text-xs font-semibold text-[#C4CFDF]"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Data Simulasi
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="android-press flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-semibold text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Data
          </button>
        </div>
      </section>

      <div className="pb-2 text-center text-[11px] text-[#6B7A92]">
        <p className="inline-flex items-center gap-1.5">
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Credit Manager v1.0 · 100% Offline SQLite
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title="Restore Database dari Backup?"
        description={
          pendingRestore
            ? `Database saat ini akan diganti dengan ${pendingRestore.customers.length} pelanggan, ${pendingRestore.credits.length} kredit, dan ${pendingRestore.payments.length} transaksi pembayaran.`
            : ''
        }
        confirmLabel="Ya, Restore"
        destructive={false}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestore(null)}
      />

      <ConfirmDialog
        open={confirmClear}
        title="Kosongkan Seluruh Database?"
        description="Semua data pelanggan, kredit, dan riwayat pembayaran di SQLite akan dihapus permanen. Pastikan Anda sudah membuat backup."
        confirmLabel="Hapus Semua"
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
};
