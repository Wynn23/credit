import type {
  CreditNotificationItem,
  CreditRecord,
  CreditStatus,
  Customer,
  EnrichedCredit,
  EnrichedCustomer,
  InstallmentItem,
  InstallmentStatus,
  PaymentRecord,
} from '../types/models';
import { addMonthsClamped, diffDaysISO, formatRupiah, getTodayISO } from './format';

export function buildInstallments(
  credit: CreditRecord,
  totalPaid: number,
  reminderDaysBefore: number,
  todayIso: string,
): InstallmentItem[] {
  if (credit.paymentType === 'flexible') {
    return [];
  }

  const tenor = Math.max(1, credit.tenorMonths);
  const principal = Math.max(0, Math.round(credit.principalAmount));
  const baseInstallment =
    credit.installmentAmount > 0
      ? Math.round(credit.installmentAmount)
      : Math.round(principal / tenor);

  let remainingToAllocate = Math.max(0, Math.round(totalPaid));
  let scheduledAllocated = 0;

  const items: InstallmentItem[] = [];

  for (let i = 0; i < tenor; i++) {
    const isLast = i === tenor - 1;
    const expectedAmount = isLast
      ? Math.max(0, principal - scheduledAllocated)
      : Math.min(baseInstallment, Math.max(0, principal - scheduledAllocated));
    scheduledAllocated += expectedAmount;

    const dueDate = addMonthsClamped(credit.firstDueDate, i, credit.dueDay);
    const daysUntilDue = diffDaysISO(dueDate, todayIso);

    const paidAmount = Math.min(expectedAmount, remainingToAllocate);
    remainingToAllocate = Math.max(0, remainingToAllocate - paidAmount);
    const remainingAmount = Math.max(0, expectedAmount - paidAmount);

    let status: InstallmentStatus;
    if (remainingAmount <= 0) {
      status = 'paid';
    } else if (daysUntilDue < 0) {
      status = 'overdue';
    } else if (daysUntilDue <= reminderDaysBefore) {
      status = paidAmount > 0 ? 'partial' : 'due_soon';
    } else if (paidAmount > 0) {
      status = 'partial';
    } else {
      status = 'upcoming';
    }

    items.push({
      number: i + 1,
      dueDate,
      expectedAmount,
      paidAmount,
      remainingAmount,
      status,
      daysUntilDue,
    });
  }

  return items;
}

export function enrichCredits(
  credits: CreditRecord[],
  customers: Customer[],
  payments: PaymentRecord[],
  reminderDaysBefore = 3,
  todayIso: string = getTodayISO(),
): EnrichedCredit[] {
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const paymentsByCredit = new Map<string, PaymentRecord[]>();

  for (const p of payments) {
    const arr = paymentsByCredit.get(p.creditId) ?? [];
    arr.push(p);
    paymentsByCredit.set(p.creditId, arr);
  }

  return credits.map((credit) => {
    const customer = customerMap.get(credit.customerId);
    const creditPayments = (paymentsByCredit.get(credit.id) ?? [])
      .slice()
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt));

    const totalPaid = creditPayments.reduce((sum, p) => sum + p.amount, 0);
    const principal = Math.max(0, Math.round(credit.principalAmount));
    const remainingDebt = Math.max(0, principal - Math.round(totalPaid));
    const progressPercent =
      principal > 0 ? Math.min(100, Math.round((totalPaid / principal) * 100)) : 100;

    const installments = buildInstallments(credit, totalPaid, reminderDaysBefore, todayIso);
    const paidInstallmentsCount = installments.filter((inst) => inst.status === 'paid').length;

    let status: CreditStatus;
    let nextDueDate: string | null = null;
    let daysUntilNextDue: number | null = null;
    let overdueDays = 0;
    let overdueAmount = 0;

    if (remainingDebt <= 0) {
      status = 'paid';
    } else if (credit.paymentType === 'fixed') {
      const unpaidInstallments = installments.filter((inst) => inst.remainingAmount > 0);
      const nextInst = unpaidInstallments[0] ?? null;
      nextDueDate = nextInst ? nextInst.dueDate : credit.firstDueDate;
      daysUntilNextDue = nextDueDate ? diffDaysISO(nextDueDate, todayIso) : null;

      const pastDueInstallments = unpaidInstallments.filter((inst) => inst.daysUntilDue < 0);
      if (pastDueInstallments.length > 0) {
        status = 'overdue';
        overdueDays = Math.abs(pastDueInstallments[0].daysUntilDue);
        overdueAmount = pastDueInstallments.reduce((sum, inst) => sum + inst.remainingAmount, 0);
      } else if (daysUntilNextDue !== null && daysUntilNextDue <= reminderDaysBefore) {
        status = 'due_soon';
      } else {
        status = 'active';
      }
    } else {
      nextDueDate = credit.firstDueDate;
      daysUntilNextDue = diffDaysISO(credit.firstDueDate, todayIso);
      if (daysUntilNextDue < 0) {
        status = 'overdue';
        overdueDays = Math.abs(daysUntilNextDue);
        overdueAmount = remainingDebt;
      } else if (daysUntilNextDue <= reminderDaysBefore) {
        status = 'due_soon';
      } else {
        status = 'active';
      }
    }

    return {
      ...credit,
      customerName: customer?.name ?? 'Pelanggan Dihapus',
      customerPhone: customer?.phone ?? '',
      totalPaid: Math.round(totalPaid),
      remainingDebt,
      progressPercent,
      status,
      nextDueDate,
      daysUntilNextDue,
      overdueDays,
      overdueAmount: Math.round(overdueAmount),
      paidInstallmentsCount,
      installments,
      payments: creditPayments,
    };
  });
}

export function enrichCustomers(
  customers: Customer[],
  enrichedCredits: EnrichedCredit[],
): EnrichedCustomer[] {
  const byCustomer = new Map<string, EnrichedCredit[]>();
  for (const cr of enrichedCredits) {
    const list = byCustomer.get(cr.customerId) ?? [];
    list.push(cr);
    byCustomer.set(cr.customerId, list);
  }

  return customers.map((customer) => {
    const list = byCustomer.get(customer.id) ?? [];
    const activeCredits = list.filter((c) => c.status !== 'paid');
    const overdueCredits = list.filter((c) => c.status === 'overdue');

    return {
      ...customer,
      creditsCount: list.length,
      activeCreditsCount: activeCredits.length,
      overdueCreditsCount: overdueCredits.length,
      totalPrincipal: list.reduce((s, c) => s + c.principalAmount, 0),
      totalPaid: list.reduce((s, c) => s + c.totalPaid, 0),
      totalRemainingDebt: list.reduce((s, c) => s + c.remainingDebt, 0),
      totalOverdueAmount: list.reduce((s, c) => s + c.overdueAmount, 0),
    };
  });
}

export function buildCreditNotifications(
  enrichedCredits: EnrichedCredit[],
  reminderDaysBefore = 3,
): CreditNotificationItem[] {
  const notifications: CreditNotificationItem[] = [];

  for (const credit of enrichedCredits) {
    if (credit.status === 'paid' || !credit.nextDueDate || credit.daysUntilNextDue === null) {
      continue;
    }

    if (credit.status === 'overdue') {
      const amt = credit.overdueAmount > 0 ? credit.overdueAmount : credit.remainingDebt;
      notifications.push({
        id: `notif_${credit.id}`,
        creditId: credit.id,
        customerId: credit.customerId,
        customerName: credit.customerName,
        itemName: credit.itemName,
        dueDate: credit.nextDueDate,
        amountDue: amt,
        severity: 'overdue',
        daysDiff: -credit.overdueDays,
        title: `Terlambat ${credit.overdueDays} hari`,
        message: `${credit.customerName} (${credit.itemName}) menunggak ${formatRupiah(amt)}.`,
      });
    } else if (credit.daysUntilNextDue === 0) {
      const nextInst = credit.installments.find((i) => i.remainingAmount > 0);
      const amt =
        credit.paymentType === 'fixed' && nextInst
          ? nextInst.remainingAmount
          : credit.remainingDebt;
      notifications.push({
        id: `notif_${credit.id}`,
        creditId: credit.id,
        customerId: credit.customerId,
        customerName: credit.customerName,
        itemName: credit.itemName,
        dueDate: credit.nextDueDate,
        amountDue: amt,
        severity: 'due_today',
        daysDiff: 0,
        title: 'Jatuh tempo hari ini',
        message: `Tagihan ${credit.customerName} (${credit.itemName}) sebesar ${formatRupiah(amt)} jatuh tempo hari ini.`,
      });
    } else if (credit.daysUntilNextDue > 0 && credit.daysUntilNextDue <= reminderDaysBefore) {
      const nextInst = credit.installments.find((i) => i.remainingAmount > 0);
      const amt =
        credit.paymentType === 'fixed' && nextInst
          ? nextInst.remainingAmount
          : credit.remainingDebt;
      notifications.push({
        id: `notif_${credit.id}`,
        creditId: credit.id,
        customerId: credit.customerId,
        customerName: credit.customerName,
        itemName: credit.itemName,
        dueDate: credit.nextDueDate,
        amountDue: amt,
        severity: 'due_soon',
        daysDiff: credit.daysUntilNextDue,
        title: `Jatuh tempo ${credit.daysUntilNextDue} hari lagi`,
        message: `${credit.customerName} (${credit.itemName}) jatuh tempo dalam ${credit.daysUntilNextDue} hari (${formatRupiah(amt)}).`,
      });
    }
  }

  const severityOrder = { overdue: 0, due_today: 1, due_soon: 2 };
  return notifications.sort((a, b) => {
    const s = severityOrder[a.severity] - severityOrder[b.severity];
    if (s !== 0) return s;
    return a.daysDiff - b.daysDiff;
  });
}
