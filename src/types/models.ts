export type PaymentType = 'fixed' | 'flexible';

export type PaymentMethod = 'Tunai' | 'Transfer' | 'QRIS' | 'E-Wallet';

export type CreditStatus = 'active' | 'due_soon' | 'overdue' | 'paid';

export type InstallmentStatus = 'paid' | 'partial' | 'overdue' | 'due_soon' | 'upcoming';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreditRecord {
  id: string;
  customerId: string;
  itemName: string;
  itemCategory: string;
  itemPrice: number;
  marginAmount: number;
  totalPrice: number;
  downPayment: number;
  principalAmount: number;
  paymentType: PaymentType;
  tenorMonths: number;
  installmentAmount: number;
  startDate: string; // YYYY-MM-DD
  firstDueDate: string; // YYYY-MM-DD
  dueDay: number; // 1..31
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  creditId: string;
  customerId: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  installmentNumber: number | null;
  notes: string;
  createdAt: string;
}

export interface InstallmentItem {
  number: number;
  dueDate: string;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: InstallmentStatus;
  daysUntilDue: number;
}

export interface EnrichedCredit extends CreditRecord {
  customerName: string;
  customerPhone: string;
  totalPaid: number;
  remainingDebt: number;
  progressPercent: number;
  status: CreditStatus;
  nextDueDate: string | null;
  daysUntilNextDue: number | null;
  overdueDays: number;
  overdueAmount: number;
  paidInstallmentsCount: number;
  installments: InstallmentItem[];
  payments: PaymentRecord[];
}

export interface EnrichedCustomer extends Customer {
  creditsCount: number;
  activeCreditsCount: number;
  overdueCreditsCount: number;
  totalPrincipal: number;
  totalPaid: number;
  totalRemainingDebt: number;
  totalOverdueAmount: number;
}

export interface CreditNotificationItem {
  id: string;
  creditId: string;
  customerId: string;
  customerName: string;
  itemName: string;
  dueDate: string;
  amountDue: number;
  severity: 'overdue' | 'due_today' | 'due_soon';
  daysDiff: number; // negative = overdue days, 0 = today, positive = days left
  title: string;
  message: string;
}

export interface AppSettings {
  reminderDaysBefore: number;
  reminderHour: number;
  notificationsEnabled: boolean;
}

export interface BackupPayload {
  app: 'Credit Manager';
  schemaVersion: number;
  exportedAt: string;
  customers: Customer[];
  credits: CreditRecord[];
  payments: PaymentRecord[];
  settings: AppSettings;
}

export type TabRoute = 'dashboard' | 'customers' | 'credits' | 'history' | 'more';
