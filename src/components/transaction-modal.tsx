"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import type { CategoryDTO, TransactionDTO } from "@/lib/finance-queries";

type TransactionModalProps = {
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  categories: CategoryDTO[];
  onCategoryCreated: (category: CategoryDTO) => void;
  initialTransaction?: TransactionDTO | null;
};

const CATEGORY_COLORS = [
  "#0D7A5F",
  "#2563EB",
  "#D97706",
  "#DC2626",
  "#7C3AED",
  "#DB2777",
  "#0284C7",
  "#475569",
];

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function TransactionModal({
  onClose,
  onSaved,
  categories,
  onCategoryCreated,
  initialTransaction,
}: TransactionModalProps) {
  const isEditing = Boolean(initialTransaction);
  const initialType = initialTransaction?.type ?? "EXPENSE";

  const [type, setType] = useState<"INCOME" | "EXPENSE">(initialType);
  const [title, setTitle] = useState(initialTransaction?.title ?? "");
  const [amount, setAmount] = useState(
    initialTransaction ? String(initialTransaction.amount) : ""
  );
  const [categoryId, setCategoryId] = useState(() => {
    if (initialTransaction?.categoryId) return initialTransaction.categoryId;
    return categories.find((c) => c.type === initialType)?.id ?? "";
  });
  const [date, setDate] = useState(
    initialTransaction?.date ?? getTodayDateString()
  );
  const [notes, setNotes] = useState(initialTransaction?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Quick inline custom category creation
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryColor, setNewCategoryColor] = useState(CATEGORY_COLORS[0]);
  const [creatingCategory, setCreatingCategory] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  function handleTypeChange(nextType: "INCOME" | "EXPENSE") {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id ?? "");
    }
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleCreateCategory() {
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      setError("Nama kategori baru minimal 2 karakter");
      return;
    }

    setCreatingCategory(true);
    setError(null);

    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          type,
          color: newCategoryColor,
          icon: "tag",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal membuat kategori baru");
        return;
      }
      onCategoryCreated(data.category);
      setCategoryId(data.category.id);
      setNewCategoryName("");
      setShowNewCategory(false);
    } catch {
      setError("Koneksi gagal saat membuat kategori baru");
    } finally {
      setCreatingCategory(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const numericAmount = Number(amount.replace(/[^\d]/g, ""));
    if (!title.trim()) {
      setError("Judul transaksi wajib diisi");
      return;
    }
    if (!numericAmount || numericAmount <= 0) {
      setError("Nominal transaksi harus lebih dari Rp 0");
      return;
    }
    if (!categoryId) {
      setError("Pilih kategori transaksi terlebih dahulu");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isEditing
        ? `/api/transactions/${initialTransaction!.id}`
        : "/api/transactions";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          amount: numericAmount,
          type,
          categoryId,
          date,
          notes: notes.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan transaksi");
        return;
      }

      await onSaved();
      onClose();
    } catch {
      setError("Terjadi gangguan jaringan saat menyimpan transaksi");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="tx-modal-title" className="text-lg font-semibold text-slate-900">
            {isEditing ? "Edit Transaksi" : "Catat Transaksi Baru"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir transaksi"
            className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          {/* Type Selector */}
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">
              Jenis Transaksi
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => handleTypeChange("EXPENSE")}
                className={`py-2 px-3 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  type === "EXPENSE"
                    ? "bg-white text-[#BE123C] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("INCOME")}
                className={`py-2 px-3 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  type === "INCOME"
                    ? "bg-white text-[#0D7A5F] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Pemasukan
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label
              htmlFor="tx-title"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Judul Transaksi
            </label>
            <input
              id="tx-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === "EXPENSE"
                  ? "Contoh: Makan siang, Token listrik"
                  : "Contoh: Gaji bulanan, Proyek desain"
              }
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
            />
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Nominal (Rupiah)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500">
                  Rp
                </span>
                <input
                  id="tx-amount"
                  type="text"
                  inputMode="numeric"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
                  placeholder="50000"
                  className="w-full rounded-lg border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
              />
            </div>
          </div>

          {/* Category + inline creator */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="tx-category"
                className="block text-sm font-medium text-slate-700"
              >
                Kategori
              </label>
              <button
                type="button"
                onClick={() => setShowNewCategory((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0D7A5F] hover:text-[#095C47] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {showNewCategory ? "Batal tambah" : "Kategori baru"}
              </button>
            </div>

            <select
              id="tx-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
            >
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            {showNewCategory && (
              <div className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nama kategori baru"
                    maxLength={40}
                    className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0D7A5F] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={creatingCategory}
                    onClick={handleCreateCategory}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    {creatingCategory ? "Menambah..." : "Tambah"}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-600 mr-1">Warna:</span>
                  {CATEGORY_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewCategoryColor(color)}
                      aria-label={`Pilih warna ${color}`}
                      className={`h-5 w-5 rounded-full cursor-pointer transition-transform ${
                        newCategoryColor === color
                          ? "ring-2 ring-offset-1 ring-slate-900 scale-110"
                          : ""
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="tx-notes"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Catatan <span className="text-slate-400 font-normal">(opsional)</span>
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tambahkan detail singkat bila perlu"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#0D7A5F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#095C47] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? "Menyimpan..."
                : isEditing
                  ? "Simpan Perubahan"
                  : "Simpan Transaksi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
