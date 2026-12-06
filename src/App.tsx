import React, { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  Bell,
  CreditCard,
  History,
  LayoutDashboard,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AppDataProvider, useAppData } from './context/AppDataContext';
import { tapHaptic } from './services/haptics';
import type { CreditRecord, Customer, TabRoute } from './types/models';
import { CustomerFormSheet } from './components/CustomerFormSheet';
import { CustomerDetailSheet } from './components/CustomerDetailSheet';
import { CreditFormSheet } from './components/CreditFormSheet';
import { CreditDetailSheet } from './components/CreditDetailSheet';
import { PaymentFormSheet } from './components/PaymentFormSheet';
import { NotificationSheet } from './components/NotificationSheet';
import { DashboardPage } from './pages/DashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { CreditsPage } from './pages/CreditsPage';
import { HistoryPage } from './pages/HistoryPage';
import { MorePage } from './pages/MorePage';

const NAV_ITEMS: Array<{
  key: TabRoute;
  label: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'dashboard',
    label: 'Beranda',
    title: 'Credit Manager',
    subtitle: 'Panel keuangan offline',
    icon: LayoutDashboard,
  },
  {
    key: 'customers',
    label: 'Pelanggan',
    title: 'Data Pelanggan',
    subtitle: 'Kelola relasi & kontak',
    icon: Users,
  },
  {
    key: 'credits',
    label: 'Kredit',
    title: 'Daftar Kredit',
    subtitle: 'Pantau seluruh cicilan',
    icon: CreditCard,
  },
  {
    key: 'history',
    label: 'Riwayat',
    title: 'Riwayat Bayar',
    subtitle: 'Jejak pembayaran masuk',
    icon: History,
  },
  {
    key: 'more',
    label: 'Lainnya',
    title: 'Laporan & Backup',
    subtitle: 'Analitik, pengingat, arsip',
    icon: PieChart,
  },
];

const AppShell: React.FC = () => {
  const {
    loading,
    dbError,
    refreshAll,
    enrichedCredits,
    enrichedCustomers,
    notifications,
    toast,
  } = useAppData();

  const [tab, setTab] = useState<TabRoute>('dashboard');

  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [creditFormOpen, setCreditFormOpen] = useState(false);
  const [editingCredit, setEditingCredit] = useState<CreditRecord | null>(null);
  const [lockedCustomerId, setLockedCustomerId] = useState<string | null>(null);
  const [selectedCreditId, setSelectedCreditId] = useState<string | null>(null);

  const [paymentFormOpen, setPaymentFormOpen] = useState(false);
  const [payCreditId, setPayCreditId] = useState<string | null>(null);
  const [paySuggestedAmt, setPaySuggestedAmt] = useState<number | null>(null);
  const [payInstallmentNum, setPayInstallmentNum] = useState<number | null>(null);

  const [notifOpen, setNotifOpen] = useState(false);

  const selectedCustomer = useMemo(
    () => enrichedCustomers.find((c) => c.id === selectedCustomerId) ?? null,
    [enrichedCustomers, selectedCustomerId],
  );

  const selectedCredit = useMemo(
    () => enrichedCredits.find((c) => c.id === selectedCreditId) ?? null,
    [enrichedCredits, selectedCreditId],
  );

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#070B14' }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listenerPromise = CapApp.addListener('backButton', () => {
      if (paymentFormOpen) {
        setPaymentFormOpen(false);
      } else if (creditFormOpen) {
        setCreditFormOpen(false);
      } else if (customerFormOpen) {
        setCustomerFormOpen(false);
      } else if (notifOpen) {
        setNotifOpen(false);
      } else if (selectedCreditId) {
        setSelectedCreditId(null);
      } else if (selectedCustomerId) {
        setSelectedCustomerId(null);
      } else if (tab !== 'dashboard') {
        setTab('dashboard');
      } else {
        CapApp.exitApp().catch(() => {});
      }
    });

    return () => {
      listenerPromise.then((h) => h.remove()).catch(() => {});
    };
  }, [
    paymentFormOpen,
    creditFormOpen,
    customerFormOpen,
    notifOpen,
    selectedCreditId,
    selectedCustomerId,
    tab,
  ]);

  const activeNav = NAV_ITEMS.find((n) => n.key === tab) ?? NAV_ITEMS[0];
  const urgentCount = notifications.length;
  const hasOverdue = notifications.some((n) => n.severity === 'overdue');

  const openNewCustomer = () => {
    setEditingCustomer(null);
    setCustomerFormOpen(true);
  };

  const openEditCustomer = (c: Customer) => {
    setEditingCustomer(c);
    setCustomerFormOpen(true);
  };

  const openNewCredit = (forCustomerId?: string) => {
    setEditingCredit(null);
    setLockedCustomerId(forCustomerId ?? null);
    setCreditFormOpen(true);
  };

  const openEditCredit = (cr: CreditRecord) => {
    setEditingCredit(cr);
    setLockedCustomerId(cr.customerId);
    setCreditFormOpen(true);
  };

  const openRecordPayment = (
    creditId?: string,
    suggestedAmt?: number,
    installmentNumber?: number,
  ) => {
    setPayCreditId(creditId ?? null);
    setPaySuggestedAmt(suggestedAmt ?? null);
    setPayInstallmentNum(installmentNumber ?? null);
    setPaymentFormOpen(true);
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <div className="relative flex h-20 w-20 items-center justify-center rounded-[26px] gradient-primary animate-pop">
          <ShieldCheck className="h-10 w-10 text-[#04140d]" aria-hidden="true" />
          <span className="absolute -inset-3 -z-10 rounded-[34px] bg-emerald-500/25 blur-2xl" />
        </div>
        <p className="mt-6 text-sm font-extrabold tracking-tight text-[#F3F6FB]">
          Menyiapkan Credit Manager
        </p>
        <p className="mt-1 text-xs text-[#94A3B8]">Memuat database SQLite lokal…</p>
        <div className="mt-5 h-1.5 w-44 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full w-1/2 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
            style={{ animation: 'shimmer 1.3s linear infinite', backgroundSize: '200% 100%' }}
          />
        </div>
      </div>
    );
  }

  if (dbError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <div className="glass-strong max-w-sm rounded-[28px] p-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-3 text-base font-bold text-rose-200">Database SQLite Tidak Siap</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{dbError}</p>
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="android-press gradient-primary mt-5 inline-flex min-h-11 items-center gap-2 rounded-2xl px-5 text-xs font-extrabold"
          >
            <RefreshCw className="h-4 w-4" />
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh">
      {/* Ambient background glows */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 right-[-10%] h-72 w-72 rounded-full bg-emerald-500/20 blur-[90px]" />
        <div className="absolute left-[-15%] top-24 h-64 w-64 rounded-full bg-violet-500/16 blur-[90px]" />
        <div className="absolute bottom-10 left-1/2 h-64 w-80 -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[100px]" />
      </div>

      {/* Fixed Top App Bar */}
      <header className="safe-top sticky top-0 z-30 bg-[#070B14]/55 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-between px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl gradient-primary">
              <ShieldCheck className="h-5 w-5 text-[#04140d]" aria-hidden="true" />
              <span className="absolute -inset-1.5 -z-10 rounded-[18px] bg-emerald-500/30 blur-lg" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[17px] font-extrabold tracking-tight text-[#F3F6FB]">
                {activeNav.title}
              </h1>
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#94A3B8]">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                {activeNav.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              void tapHaptic();
              setNotifOpen(true);
            }}
            aria-label={`Notifikasi jatuh tempo (${urgentCount})`}
            className="android-press relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/8 bg-white/[0.04] text-[#CBD5E1] active:bg-white/[0.08]"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {urgentCount > 0 && (
              <span
                className={`font-mono-num absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white ring-2 ring-[#070B14] ${
                  hasOverdue ? 'bg-rose-500' : 'bg-amber-500'
                }`}
              >
                {urgentCount > 99 ? '99+' : urgentCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-lg px-4 pb-32 pt-3">
        <div key={tab} className="animate-fade">
          {tab === 'dashboard' && (
            <DashboardPage
              onNavigate={(nextTab) => {
                void tapHaptic();
                setTab(nextTab);
              }}
              onAddCustomer={openNewCustomer}
              onAddCredit={() => openNewCredit()}
              onRecordPayment={(id, amt) => openRecordPayment(id, amt)}
              onSelectCredit={(cr) => setSelectedCreditId(cr.id)}
            />
          )}
          {tab === 'customers' && (
            <CustomersPage
              onAddCustomer={openNewCustomer}
              onSelectCustomer={(c) => setSelectedCustomerId(c.id)}
            />
          )}
          {tab === 'credits' && (
            <CreditsPage
              onAddCredit={() => openNewCredit()}
              onSelectCredit={(cr) => setSelectedCreditId(cr.id)}
              onPayCredit={(id, amt) => openRecordPayment(id, amt)}
            />
          )}
          {tab === 'history' && (
            <HistoryPage
              onRecordPayment={() => openRecordPayment()}
              onSelectCredit={(cr) => setSelectedCreditId(cr.id)}
            />
          )}
          {tab === 'more' && <MorePage />}
        </div>
      </main>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex justify-center px-4"
        >
          <div
            className={`glass-strong animate-pop flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-semibold shadow-2xl ${
              toast.tone === 'error'
                ? 'text-rose-200'
                : toast.tone === 'info'
                  ? 'text-sky-200'
                  : 'text-emerald-200'
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                toast.tone === 'error'
                  ? 'bg-rose-400'
                  : toast.tone === 'info'
                    ? 'bg-sky-400'
                    : 'bg-emerald-400'
              }`}
            />
            {toast.message}
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="safe-bottom-nav nav-blur fixed inset-x-0 bottom-0 z-30"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1 px-2 pt-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  void tapHaptic();
                  setTab(item.key);
                }}
                aria-current={active ? 'page' : undefined}
                className="android-press flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1"
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-all duration-200 ${
                    active ? 'nav-active' : 'text-[#7C8AA3]'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span
                  className={`text-[10.5px] font-bold tracking-tight ${
                    active ? 'text-emerald-300' : 'text-[#7C8AA3]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Bottom Sheets */}
      <CustomerFormSheet
        open={customerFormOpen}
        initialCustomer={editingCustomer}
        onClose={() => setCustomerFormOpen(false)}
      />

      <CustomerDetailSheet
        customer={selectedCustomer}
        onClose={() => setSelectedCustomerId(null)}
        onEditCustomer={openEditCustomer}
        onAddCreditForCustomer={(cid) => openNewCredit(cid)}
        onSelectCredit={(cr) => setSelectedCreditId(cr.id)}
        onPayCredit={(cid) => openRecordPayment(cid)}
      />

      <CreditFormSheet
        open={creditFormOpen}
        initialCredit={editingCredit}
        lockedCustomerId={lockedCustomerId}
        onClose={() => setCreditFormOpen(false)}
      />

      <CreditDetailSheet
        credit={selectedCredit}
        onClose={() => setSelectedCreditId(null)}
        onEditCredit={openEditCredit}
        onPayCredit={(cid, amt, instNum) => openRecordPayment(cid, amt, instNum)}
      />

      <PaymentFormSheet
        open={paymentFormOpen}
        preselectedCreditId={payCreditId}
        suggestedAmount={paySuggestedAmt}
        suggestedInstallmentNumber={payInstallmentNum}
        onClose={() => setPaymentFormOpen(false)}
      />

      <NotificationSheet
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        onSelectCredit={(cid) => setSelectedCreditId(cid)}
        onPayCredit={(cid, amt) => openRecordPayment(cid, amt)}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppDataProvider>
      <AppShell />
    </AppDataProvider>
  );
};

export default App;
