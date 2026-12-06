import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { dbService, DEFAULT_SETTINGS } from '../db/database';
import { syncLocalDueNotifications } from '../services/notifications';
import type {
  AppSettings,
  BackupPayload,
  CreditNotificationItem,
  CreditRecord,
  Customer,
  EnrichedCredit,
  EnrichedCustomer,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
} from '../types/models';
import { buildCreditNotifications, enrichCredits, enrichCustomers } from '../utils/creditMath';
import { addMonthsClamped, createId, getTodayISO } from '../utils/format';

export interface CustomerInput {
  id?: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
}

export interface CreditInput {
  id?: string;
  customerId: string;
  itemName: string;
  itemCategory: string;
  itemPrice: number;
  marginAmount: number;
  downPayment: number;
  paymentType: PaymentType;
  tenorMonths: number;
  startDate: string;
  firstDueDate: string;
  notes: string;
}

export interface PaymentInput {
  creditId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  installmentNumber?: number | null;
  notes?: string;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppDataContextValue {
  loading: boolean;
  dbError: string | null;
  customers: Customer[];
  credits: CreditRecord[];
  payments: PaymentRecord[];
  settings: AppSettings;
  enrichedCredits: EnrichedCredit[];
  enrichedCustomers: EnrichedCustomer[];
  notifications: CreditNotificationItem[];
  toast: ToastState | null;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  refreshAll: () => Promise<void>;
  saveCustomer: (input: CustomerInput) => Promise<Customer>;
  removeCustomer: (customerId: string) => Promise<void>;
  saveCredit: (input: CreditInput) => Promise<CreditRecord>;
  removeCredit: (creditId: string) => Promise<void>;
  recordPayment: (input: PaymentInput) => Promise<PaymentRecord>;
  removePayment: (paymentId: string) => Promise<void>;
  updateSettings: (next: AppSettings) => Promise<void>;
  exportBackup: () => Promise<BackupPayload>;
  restoreBackup: (payload: BackupPayload) => Promise<void>;
  clearAllData: () => Promise<void>;
  loadSampleData: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [credits, setCredits] = useState<CreditRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshAll = useCallback(async () => {
    try {
      setDbError(null);
      const data = await dbService.loadAll();
      setCustomers(data.customers);
      setCredits(data.credits);
      setPayments(data.payments);
      setSettings(data.settings);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat database SQLite lokal.';
      setDbError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const todayIso = getTodayISO();

  const enrichedCredits = useMemo(
    () => enrichCredits(credits, customers, payments, settings.reminderDaysBefore, todayIso),
    [credits, customers, payments, settings.reminderDaysBefore, todayIso],
  );

  const enrichedCustomers = useMemo(
    () => enrichCustomers(customers, enrichedCredits),
    [customers, enrichedCredits],
  );

  const notifications = useMemo(
    () => buildCreditNotifications(enrichedCredits, settings.reminderDaysBefore),
    [enrichedCredits, settings.reminderDaysBefore],
  );

  useEffect(() => {
    if (!loading) {
      void syncLocalDueNotifications(enrichedCredits, settings);
    }
  }, [loading, enrichedCredits, settings]);

  const saveCustomer = useCallback(
    async (input: CustomerInput): Promise<Customer> => {
      const now = new Date().toISOString();
      const existing = input.id ? customers.find((c) => c.id === input.id) : undefined;
      const customer: Customer = {
        id: existing ? existing.id : createId('cust'),
        name: input.name.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        notes: input.notes.trim(),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      await dbService.upsertCustomer(customer);
      await refreshAll();
      return customer;
    },
    [customers, refreshAll],
  );

  const removeCustomer = useCallback(
    async (customerId: string) => {
      await dbService.deleteCustomer(customerId);
      await refreshAll();
    },
    [refreshAll],
  );

  const saveCredit = useCallback(
    async (input: CreditInput): Promise<CreditRecord> => {
      const now = new Date().toISOString();
      const existing = input.id ? credits.find((c) => c.id === input.id) : undefined;
      const itemPrice = Math.max(0, Math.round(input.itemPrice));
      const marginAmount = Math.max(0, Math.round(input.marginAmount));
      const totalPrice = itemPrice + marginAmount;
      const downPayment = Math.min(totalPrice, Math.max(0, Math.round(input.downPayment)));
      const principalAmount = Math.max(0, totalPrice - downPayment);
      const tenorMonths = input.paymentType === 'fixed' ? Math.max(1, Math.round(input.tenorMonths)) : 1;
      const installmentAmount =
        input.paymentType === 'fixed' ? Math.round(principalAmount / tenorMonths) : 0;

      const firstDueParts = input.firstDueDate.split('-').map(Number);
      const dueDay = firstDueParts[2] || 1;

      const record: CreditRecord = {
        id: existing ? existing.id : createId('cred'),
        customerId: input.customerId,
        itemName: input.itemName.trim(),
        itemCategory: input.itemCategory || 'Lainnya',
        itemPrice,
        marginAmount,
        totalPrice,
        downPayment,
        principalAmount,
        paymentType: input.paymentType,
        tenorMonths,
        installmentAmount,
        startDate: input.startDate,
        firstDueDate: input.firstDueDate,
        dueDay,
        notes: input.notes.trim(),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };

      await dbService.upsertCredit(record);
      await refreshAll();
      return record;
    },
    [credits, refreshAll],
  );

  const removeCredit = useCallback(
    async (creditId: string) => {
      await dbService.deleteCredit(creditId);
      await refreshAll();
    },
    [refreshAll],
  );

  const recordPayment = useCallback(
    async (input: PaymentInput): Promise<PaymentRecord> => {
      const credit = credits.find((c) => c.id === input.creditId);
      if (!credit) {
        throw new Error('Data kredit tidak ditemukan.');
      }
      const payment: PaymentRecord = {
        id: createId('pay'),
        creditId: credit.id,
        customerId: credit.customerId,
        amount: Math.max(1, Math.round(input.amount)),
        paymentDate: input.paymentDate,
        paymentMethod: input.paymentMethod,
        installmentNumber: input.installmentNumber ?? null,
        notes: (input.notes ?? '').trim(),
        createdAt: new Date().toISOString(),
      };
      await dbService.insertPayment(payment);
      await refreshAll();
      return payment;
    },
    [credits, refreshAll],
  );

  const removePayment = useCallback(
    async (paymentId: string) => {
      await dbService.deletePayment(paymentId);
      await refreshAll();
    },
    [refreshAll],
  );

  const updateSettings = useCallback(
    async (next: AppSettings) => {
      await dbService.saveSettings(next);
      setSettings(next);
    },
    [],
  );

  const exportBackup = useCallback(async () => {
    return dbService.exportBackup();
  }, []);

  const restoreBackup = useCallback(
    async (payload: BackupPayload) => {
      await dbService.restoreBackup(payload);
      await refreshAll();
    },
    [refreshAll],
  );

  const clearAllData = useCallback(async () => {
    await dbService.clearAll();
    await refreshAll();
  }, [refreshAll]);

  const loadSampleData = useCallback(async () => {
    const today = getTodayISO();
    const now = new Date().toISOString();

    const twoMonthsAgo = addMonthsClamped(today, -2);
    const oneMonthAgo = addMonthsClamped(today, -1);
    const fiveDaysAgo = (() => {
      const d = new Date();
      d.setDate(d.getDate() - 5);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();
    const twoDaysLater = (() => {
      const d = new Date();
      d.setDate(d.getDate() + 2);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();
    const twentyDaysLater = (() => {
      const d = new Date();
      d.setDate(d.getDate() + 20);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();

    const c1: Customer = {
      id: createId('cust'),
      name: 'Budi Santoso',
      phone: '081234567890',
      address: 'Jl. Merdeka No. 14, Bandung',
      notes: 'Pelanggan tetap, bayar tiap awal bulan',
      createdAt: now,
      updatedAt: now,
    };
    const c2: Customer = {
      id: createId('cust'),
      name: 'Siti Rahmawati',
      phone: '085611223344',
      address: 'Komp. Griya Asri Blok B3',
      notes: 'Lebih suka bayar transfer BCA',
      createdAt: now,
      updatedAt: now,
    };
    const c3: Customer = {
      id: createId('cust'),
      name: 'Hendra Wijaya',
      phone: '081399887766',
      address: 'Jl. Sudirman Gang 4 No. 9',
      notes: '',
      createdAt: now,
      updatedAt: now,
    };

    const cr1: CreditRecord = {
      id: createId('cred'),
      customerId: c1.id,
      itemName: 'Samsung Galaxy A55 5G',
      itemCategory: 'Elektronik',
      itemPrice: 5500000,
      marginAmount: 500000,
      totalPrice: 6000000,
      downPayment: 1200000,
      principalAmount: 4800000,
      paymentType: 'fixed',
      tenorMonths: 6,
      installmentAmount: 800000,
      startDate: twoMonthsAgo,
      firstDueDate: oneMonthAgo,
      dueDay: Number(oneMonthAgo.split('-')[2]),
      notes: 'Garansi resmi 1 tahun',
      createdAt: now,
      updatedAt: now,
    };
    const cr2: CreditRecord = {
      id: createId('cred'),
      customerId: c1.id,
      itemName: 'Mesin Cuci LG 8Kg',
      itemCategory: 'Rumah Tangga',
      itemPrice: 3200000,
      marginAmount: 300000,
      totalPrice: 3500000,
      downPayment: 500000,
      principalAmount: 3000000,
      paymentType: 'flexible',
      tenorMonths: 1,
      installmentAmount: 0,
      startDate: oneMonthAgo,
      firstDueDate: twoDaysLater,
      dueDay: Number(twoDaysLater.split('-')[2]),
      notes: 'Pembayaran fleksibel sesuai panen toko',
      createdAt: now,
      updatedAt: now,
    };
    const cr3: CreditRecord = {
      id: createId('cred'),
      customerId: c2.id,
      itemName: 'Kulkas Sharp 2 Pintu',
      itemCategory: 'Rumah Tangga',
      itemPrice: 3800000,
      marginAmount: 400000,
      totalPrice: 4200000,
      downPayment: 600000,
      principalAmount: 3600000,
      paymentType: 'fixed',
      tenorMonths: 6,
      installmentAmount: 600000,
      startDate: oneMonthAgo,
      firstDueDate: fiveDaysAgo,
      dueDay: Number(fiveDaysAgo.split('-')[2]),
      notes: 'Pengingat WA sebelum tanggal jatuh tempo',
      createdAt: now,
      updatedAt: now,
    };
    const cr4: CreditRecord = {
      id: createId('cred'),
      customerId: c3.id,
      itemName: 'TV LED Polytron 43"',
      itemCategory: 'Elektronik',
      itemPrice: 2800000,
      marginAmount: 200000,
      totalPrice: 3000000,
      downPayment: 1000000,
      principalAmount: 2000000,
      paymentType: 'fixed',
      tenorMonths: 4,
      installmentAmount: 500000,
      startDate: twoMonthsAgo,
      firstDueDate: twentyDaysLater,
      dueDay: Number(twentyDaysLater.split('-')[2]),
      notes: 'Sudah lunas lebih cepat',
      createdAt: now,
      updatedAt: now,
    };

    const p1: PaymentRecord = {
      id: createId('pay'),
      creditId: cr1.id,
      customerId: c1.id,
      amount: 800000,
      paymentDate: oneMonthAgo,
      paymentMethod: 'Transfer',
      installmentNumber: 1,
      notes: 'Angsuran ke-1 tepat waktu',
      createdAt: now,
    };
    const p2: PaymentRecord = {
      id: createId('pay'),
      creditId: cr2.id,
      customerId: c1.id,
      amount: 1250000,
      paymentDate: today,
      paymentMethod: 'Tunai',
      installmentNumber: null,
      notes: 'Cicilan fleksibel tahap 1',
      createdAt: now,
    };
    const p3: PaymentRecord = {
      id: createId('pay'),
      creditId: cr4.id,
      customerId: c3.id,
      amount: 2000000,
      paymentDate: today,
      paymentMethod: 'QRIS',
      installmentNumber: 1,
      notes: 'Pelunasan langsung',
      createdAt: now,
    };

    const payload: BackupPayload = {
      app: 'Credit Manager',
      schemaVersion: 1,
      exportedAt: now,
      customers: [c1, c2, c3],
      credits: [cr1, cr2, cr3, cr4],
      payments: [p1, p2, p3],
      settings,
    };

    await dbService.restoreBackup(payload);
    await refreshAll();
  }, [refreshAll, settings]);

  const value = useMemo<AppDataContextValue>(
    () => ({
      loading,
      dbError,
      customers,
      credits,
      payments,
      settings,
      enrichedCredits,
      enrichedCustomers,
      notifications,
      toast,
      showToast,
      refreshAll,
      saveCustomer,
      removeCustomer,
      saveCredit,
      removeCredit,
      recordPayment,
      removePayment,
      updateSettings,
      exportBackup,
      restoreBackup,
      clearAllData,
      loadSampleData,
    }),
    [
      loading,
      dbError,
      customers,
      credits,
      payments,
      settings,
      enrichedCredits,
      enrichedCustomers,
      notifications,
      toast,
      showToast,
      refreshAll,
      saveCustomer,
      removeCustomer,
      saveCredit,
      removeCredit,
      recordPayment,
      removePayment,
      updateSettings,
      exportBackup,
      restoreBackup,
      clearAllData,
      loadSampleData,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData harus dipakai di dalam AppDataProvider');
  }
  return ctx;
}
