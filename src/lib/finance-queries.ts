import "server-only";
import type { Prisma, TransactionType } from "@prisma/client";
import { prisma } from "./prisma";
import { getCurrentMonthKey } from "./format";

export type CategoryDTO = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  color: string;
  icon: string;
};

export type TransactionDTO = {
  id: string;
  title: string;
  amount: number;
  type: "INCOME" | "EXPENSE";
  date: string;
  notes: string | null;
  categoryId: string;
  category: CategoryDTO;
};

export type CategoryBreakdownItem = {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  total: number;
  count: number;
  percentage: number;
};

export type FinanceSummary = {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  transactionCount: number;
  savingsRate: number;
};

export type DashboardPayload = {
  month: string;
  summary: FinanceSummary;
  expenseByCategory: CategoryBreakdownItem[];
  transactions: TransactionDTO[];
  categories: CategoryDTO[];
};

export function parseMonthRange(monthParam?: string | null): {
  month: string;
  dateFilter: Prisma.DateTimeFilter | undefined;
} {
  const month = monthParam?.trim() || getCurrentMonthKey();

  if (month === "all") {
    return { month: "all", dateFilter: undefined };
  }

  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) {
    const fallback = getCurrentMonthKey();
    return parseMonthRange(fallback);
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) {
    return parseMonthRange(getCurrentMonthKey());
  }

  const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));

  return {
    month,
    dateFilter: {
      gte: start,
      lt: end,
    },
  };
}

export function serializeTransaction(tx: {
  id: string;
  title: string;
  amount: Prisma.Decimal | number;
  type: TransactionType;
  date: Date;
  notes: string | null;
  categoryId: string;
  category: {
    id: string;
    name: string;
    type: TransactionType;
    color: string;
    icon: string;
  };
}): TransactionDTO {
  return {
    id: tx.id,
    title: tx.title,
    amount: Number(tx.amount),
    type: tx.type,
    date: tx.date.toISOString().slice(0, 10),
    notes: tx.notes,
    categoryId: tx.categoryId,
    category: {
      id: tx.category.id,
      name: tx.category.name,
      type: tx.category.type,
      color: tx.category.color,
      icon: tx.category.icon,
    },
  };
}

export async function getDashboardData(
  userId: string,
  filters: {
    month?: string | null;
    type?: string | null;
    categoryId?: string | null;
    search?: string | null;
  } = {}
): Promise<DashboardPayload> {
  const { month, dateFilter } = parseMonthRange(filters.month);

  const periodWhere: Prisma.TransactionWhereInput = {
    userId,
    ...(dateFilter ? { date: dateFilter } : {}),
  };

  const validType =
    filters.type === "INCOME" || filters.type === "EXPENSE" ? filters.type : undefined;

  const trimmedSearch = filters.search?.trim() || "";

  const listWhere: Prisma.TransactionWhereInput = {
    ...periodWhere,
    ...(validType ? { type: validType } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(trimmedSearch
      ? {
          OR: [
            { title: { contains: trimmedSearch, mode: "insensitive" } },
            { notes: { contains: trimmedSearch, mode: "insensitive" } },
            { category: { name: { contains: trimmedSearch, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [categories, totalsByType, expenseGroups, transactions] = await Promise.all([
    prisma.category.findMany({
      where: { userId },
      orderBy: [{ type: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        type: true,
        color: true,
        icon: true,
      },
    }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: periodWhere,
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        ...periodWhere,
        type: "EXPENSE",
      },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.transaction.findMany({
      where: listWhere,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
            color: true,
            icon: true,
          },
        },
      },
    }),
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  let transactionCount = 0;

  for (const row of totalsByType) {
    const val = Number(row._sum.amount ?? 0);
    transactionCount += row._count._all;
    if (row.type === "INCOME") totalIncome = val;
    if (row.type === "EXPENSE") totalExpense = val;
  }

  const netBalance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const expenseByCategory: CategoryBreakdownItem[] = expenseGroups
    .map((group) => {
      const cat = categoryMap.get(group.categoryId);
      const total = Number(group._sum.amount ?? 0);
      return {
        categoryId: group.categoryId,
        name: cat?.name ?? "Lainnya",
        color: cat?.color ?? "#475569",
        icon: cat?.icon ?? "ellipsis",
        total,
        count: group._count._all,
        percentage: totalExpense > 0 ? Number(((total / totalExpense) * 100).toFixed(1)) : 0,
      };
    })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);

  return {
    month,
    summary: {
      totalIncome,
      totalExpense,
      netBalance,
      transactionCount,
      savingsRate,
    },
    expenseByCategory,
    transactions: transactions.map(serializeTransaction),
    categories,
  };
}
