"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import type { AuthUser } from "@/lib/auth";
import type {
  CategoryDTO,
  DashboardPayload,
  TransactionDTO,
} from "@/lib/finance-queries";
import { formatIDR, formatShortDate, getMonthLabel } from "@/lib/format";
import { CategoryIcon } from "./category-icon";
import { ExpenseCategoryChart } from "./expense-category-chart";
import { TransactionModal } from "./transaction-modal";

type DashboardClientProps = {
  user: AuthUser;
  initialData: DashboardPayload;
  monthOptions: { value: string; label: string }[];
};

export function DashboardClient({
  user,
  initialData,
  monthOptions,
}: DashboardClientProps) {
  const router = useRouter();

  const [data, setData] = useState<DashboardPayload>(initialData);
  const [month, setMonth] = useState<string>(initialData.month);
  const [typeFilter, setTypeFilter] = useState<"ALL" | "EXPENSE" | "INCOME">("ALL");
  const [categoryId, setCategoryId] = useState<string>("");
  const [search, setSearch] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingTx, setEditingTx] = useState<TransactionDTO | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState<boolean>(false);

  const isFirstRender = useRef(true);

  const fetchDashboard = useCallback(
    async (
      params: {
        month: string;
        typeFilter: "ALL" | "EXPENSE" | "INCOME";
        categoryId: string;
        search: string;
      },
      signal?: AbortSignal
    ) => {
      setLoading(true);
      setActionError(null);
      try {
        const qs = new URLSearchParams();
        qs.set("month", params.month);
        if (params.typeFilter !== "ALL") qs.set("type", params.typeFilter);
        if (params.categoryId) qs.set("categoryId", params.categoryId);
        if (params.search.trim()) qs.set("search", params.search.trim());

        const res = await fetch(`/api/transactions?${qs.toString()}`, {
          signal,
          cache: "no-store",
        });

        if (res.status === 401) {
          router.push("/login");
          return;
        }

        if (!res.ok) {
          const err = await res.json().catch(() => null);
          setActionError(err?.error ?? "Gagal memuat data transaksi");
          return;
        }

        const nextData: DashboardPayload = await res.json();
        setData(nextData);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setActionError("Tidak dapat terhubung ke server untuk memuat data");
        }
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchDashboard(
        { month, typeFilter, categoryId, search },
        controller.signal
      );
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [month, typeFilter, categoryId, search, fetchDashboard]);

  async function handleRefresh() {
    await fetchDashboard({ month, typeFilter, categoryId, search });
  }

  function handleCategoryCreated(newCat: CategoryDTO) {
    setData((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat].sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
    }));
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setActionError(null);
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setActionError(err?.error ?? "Gagal menghapus transaksi");
        return;
      }
      setConfirmDeleteId(null);
      await handleRefresh();
    } catch {
      setActionError("Gangguan jaringan saat menghapus transaksi");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const periodLabel = getMonthLabel(month);
  const { totalIncome, totalExpense, netBalance, transactionCount, savingsRate } =
    data.summary;

  const totalFlow = totalIncome + totalExpense;
  const incomeShare =
    totalFlow > 0 ? Math.round((totalIncome / totalFlow) * 100) : 50;

  const activeCategoryName = categoryId
    ? data.categories.find((c) => c.id === categoryId)?.name ?? null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-[#0D7A5F] text-white flex items-center justify-center shrink-0">
              <Wallet className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="block text-base font-bold tracking-tight text-slate-900">
                Saku
              </span>
              <span className="hidden sm:block text-xs text-slate-500 truncate">
                Catatan Keuangan Pribadi
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Period Selector */}
            <div className="relative flex items-center">
              <Calendar
                className="h-4 w-4 text-slate-500 absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="period-select" className="sr-only">
                Pilih periode bulan
              </label>
              <select
                id="period-select"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setCategoryId("");
                }}
                className="rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs sm:text-sm font-medium text-slate-800 hover:border-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20 cursor-pointer"
              >
                {monthOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D7A5F] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#095C47] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Catat Transaksi</span>
            </button>

            <div className="hidden md:flex items-center gap-2.5 pl-2.5 border-l border-slate-200">
              <div className="text-right leading-tight">
                <p className="text-sm font-medium text-slate-900">{user.name}</p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                title="Keluar dari akun"
                aria-label="Keluar dari akun"
                className="h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              aria-label="Keluar"
              className="md:hidden h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {actionError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-3"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Financial Summary Ledger Strip */}
        <section
          aria-label="Ringkasan arus kas"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-600">
                  Saldo Bersih
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {periodLabel}
                </span>
              </div>
              <p
                className={`mt-2 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${
                  netBalance < 0 ? "text-[#BE123C]" : "text-slate-900"
                }`}
              >
                {formatIDR(netBalance)}
              </p>
              <p className="mt-1.5 text-xs text-slate-600">
                {totalIncome > 0
                  ? `Rasio tabungan ${savingsRate}% dari pemasukan`
                  : `${transactionCount} transaksi tercatat`}
              </p>
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-600">
                  Total Pemasukan
                </span>
                <span className="h-7 w-7 rounded-md bg-emerald-50 text-[#0D7A5F] flex items-center justify-center">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0D7A5F] tabular-nums">
                {formatIDR(totalIncome)}
              </p>
              <p className="mt-1.5 text-xs text-slate-600">
                Dana masuk pada periode ini
              </p>
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-600">
                  Total Pengeluaran
                </span>
                <span className="h-7 w-7 rounded-md bg-rose-50 text-[#BE123C] flex items-center justify-center">
                  <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#BE123C] tabular-nums">
                {formatIDR(totalExpense)}
              </p>
              <p className="mt-1.5 text-xs text-slate-600">
                {data.expenseByCategory.length > 0
                  ? `Tersebar di ${data.expenseByCategory.length} kategori`
                  : "Belum ada pengeluaran tercatat"}
              </p>
            </div>
          </div>

          {/* Cashflow Balance Bar */}
          {totalFlow > 0 && (
            <div className="px-5 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center gap-3">
              <span className="text-xs font-medium text-slate-600 shrink-0">
                Arus kas
              </span>
              <div className="flex-1 h-2 rounded-full bg-rose-200 overflow-hidden">
                <div
                  className="h-full bg-[#0D7A5F] transition-all duration-300"
                  style={{ width: `${incomeShare}%` }}
                />
              </div>
              <span className="text-xs text-slate-600 tabular-nums shrink-0">
                {incomeShare}% masuk · {100 - incomeShare}% keluar
              </span>
            </div>
          )}
        </section>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Category Expense Breakdown Chart */}
          <div className="lg:col-span-5">
            <ExpenseCategoryChart
              items={data.expenseByCategory}
              totalExpense={totalExpense}
              selectedCategoryId={categoryId}
              onSelectCategory={(nextCatId) => {
                setCategoryId(nextCatId);
                if (nextCatId) {
                  setTypeFilter("EXPENSE");
                }
              }}
              periodLabel={periodLabel}
            />
          </div>

          {/* Right: Transaction Ledger */}
          <section
            aria-labelledby="ledger-heading"
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="ledger-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    Riwayat Transaksi
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Menampilkan {data.transactions.length} transaksi
                    {activeCategoryName ? ` pada kategori ${activeCategoryName}` : ""}
                  </p>
                </div>

                {loading && (
                  <span className="text-xs font-medium text-slate-500">
                    Memperbarui...
                  </span>
                )}
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <label htmlFor="tx-search" className="sr-only">
                    Cari transaksi
                  </label>
                  <input
                    id="tx-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari judul, kategori, atau catatan..."
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
                  />
                </div>

                <div
                  className="inline-flex rounded-lg bg-slate-100 p-1 shrink-0"
                  role="group"
                  aria-label="Filter tipe transaksi"
                >
                  {(
                    [
                      { key: "ALL", label: "Semua" },
                      { key: "EXPENSE", label: "Keluar" },
                      { key: "INCOME", label: "Masuk" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setTypeFilter(tab.key);
                        if (tab.key === "INCOME") {
                          setCategoryId("");
                        }
                      }}
                      className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                        typeFilter === tab.key
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Select Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="category-filter"
                  className="text-xs font-medium text-slate-600"
                >
                  Kategori:
                </label>
                <select
                  id="category-filter"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#0D7A5F] focus:outline-none cursor-pointer"
                >
                  <option value="">Semua kategori</option>
                  {data.categories
                    .filter((c) => typeFilter === "ALL" || c.type === typeFilter)
                    .map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name} (
                        {cat.type === "EXPENSE" ? "Pengeluaran" : "Pemasukan"})
                      </option>
                    ))}
                </select>

                {(categoryId || typeFilter !== "ALL" || search.trim()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryId("");
                      setTypeFilter("ALL");
                      setSearch("");
                    }}
                    className="text-xs font-medium text-[#0D7A5F] hover:underline cursor-pointer ml-1"
                  >
                    Reset filter
                  </button>
                )}
              </div>
            </div>

            {/* Transaction Rows */}
            {data.transactions.length === 0 ? (
              <div className="py-14 px-6 text-center">
                <p className="text-sm font-medium text-slate-900">
                  Belum ada transaksi yang cocok
                </p>
                <p className="text-sm text-slate-600 mt-1">
                  Tambahkan transaksi baru atau ubah filter periode dan pencarian.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTx(null);
                    setModalOpen(true);
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#095C47] transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Catat Transaksi
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.transactions.map((tx) => {
                  const isExpense = tx.type === "EXPENSE";
                  const isConfirming = confirmDeleteId === tx.id;

                  return (
                    <li
                      key={tx.id}
                      className="px-5 sm:px-6 py-4 hover:bg-slate-50/75 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0 text-white mt-0.5"
                            style={{ backgroundColor: tx.category.color }}
                          >
                            <CategoryIcon
                              name={tx.category.icon}
                              className="h-4 w-4"
                            />
                          </span>

                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {tx.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
                              <span>{tx.category.name}</span>
                              <span className="text-slate-300" aria-hidden="true">
                                |
                              </span>
                              <time dateTime={tx.date} className="tabular-nums">
                                {formatShortDate(tx.date)}
                              </time>
                            </div>
                            {tx.notes && (
                              <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                                {tx.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <span
                            className={`text-sm sm:text-base font-semibold tabular-nums ${
                              isExpense ? "text-[#BE123C]" : "text-[#0D7A5F]"
                            }`}
                          >
                            {isExpense ? "-" : "+"} {formatIDR(tx.amount)}
                          </span>

                          {isConfirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === tx.id}
                                onClick={() => handleDelete(tx.id)}
                                className="rounded px-2 py-1 text-xs font-semibold bg-[#BE123C] text-white hover:bg-rose-800 disabled:opacity-60 cursor-pointer"
                              >
                                {deletingId === tx.id ? "Menghapus..." : "Hapus"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded px-2 py-1 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Edit transaksi ${tx.title}`}
                                onClick={() => {
                                  setEditingTx(tx);
                                  setModalOpen(true);
                                }}
                                className="h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Hapus transaksi ${tx.title}`}
                                onClick={() => setConfirmDeleteId(tx.id)}
                                className="h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:text-[#BE123C] hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>

      {modalOpen && (
        <TransactionModal
          key={editingTx?.id ?? "new"}
          onClose={() => {
            setModalOpen(false);
            setEditingTx(null);
          }}
          onSaved={handleRefresh}
          categories={data.categories}
          onCategoryCreated={handleCategoryCreated}
          initialTransaction={editingTx}
        />
      )}
    </div>
  );
}
