"use client";

import { useState } from "react";
import { PieChart } from "lucide-react";
import type { CategoryBreakdownItem } from "@/lib/finance-queries";
import { formatIDR } from "@/lib/format";
import { CategoryIcon } from "./category-icon";

type ExpenseCategoryChartProps = {
  items: CategoryBreakdownItem[];
  totalExpense: number;
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  periodLabel: string;
};

export function ExpenseCategoryChart({
  items,
  totalExpense,
  selectedCategoryId,
  onSelectCategory,
  periodLabel,
}: ExpenseCategoryChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const activeId = hoveredId ?? (selectedCategoryId || null);
  const activeItem = activeId
    ? items.find((item) => item.categoryId === activeId) ?? null
    : null;

  const radius = 66;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  // Compute cumulative offsets once without mutating state during render
  const segments = items.reduce<
    Array<CategoryBreakdownItem & { dashLength: number; dashOffset: number }>
  >((acc, item) => {
    const prevUsed = acc.reduce((sum, seg) => sum + seg.dashLength, 0);
    const ratio = totalExpense > 0 ? item.total / totalExpense : 0;
    const rawLength = ratio * circumference;
    // Leave a tiny 2px hairline gap when there are multiple categories
    const gap = items.length > 1 ? Math.min(2.5, rawLength * 0.15) : 0;
    const dashLength = Math.max(0, rawLength - gap);
    acc.push({
      ...item,
      dashLength,
      dashOffset: -prevUsed,
    });
    return acc;
  }, []);

  return (
    <section
      aria-labelledby="chart-heading"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 id="chart-heading" className="text-base font-semibold text-slate-900">
            Pengeluaran per Kategori
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">{periodLabel}</p>
        </div>

        {selectedCategoryId && (
          <button
            type="button"
            onClick={() => onSelectCategory("")}
            className="text-xs font-medium text-[#0D7A5F] hover:text-[#095C47] px-2.5 py-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            Tampilkan semua
          </button>
        )}
      </div>

      {items.length === 0 || totalExpense === 0 ? (
        <div className="py-12 flex flex-col items-center text-center">
          <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
            <PieChart className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-slate-900">
            Belum ada pengeluaran
          </p>
          <p className="text-sm text-slate-600 mt-1 max-w-xs">
            Catat transaksi pengeluaran pertama Anda untuk melihat distribusi per kategori.
          </p>
        </div>
      ) : (
        <div className="pt-5 space-y-6">
          {/* Interactive Donut Ring */}
          <div className="flex flex-col items-center">
            <div className="relative w-48 h-48 flex items-center justify-center">
              <svg
                viewBox="0 0 180 180"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label={`Grafik donat pengeluaran per kategori dengan total ${formatIDR(totalExpense)}`}
              >
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="transparent"
                  stroke="#F1F5F9"
                  strokeWidth={strokeWidth}
                />
                {segments.map((seg) => {
                  const isHighlighted = activeId === seg.categoryId;
                  const isDimmed = activeId !== null && !isHighlighted;
                  return (
                    <circle
                      key={seg.categoryId}
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="transparent"
                      stroke={seg.color}
                      strokeWidth={isHighlighted ? strokeWidth + 4 : strokeWidth}
                      strokeDasharray={`${seg.dashLength} ${circumference}`}
                      strokeDashoffset={seg.dashOffset}
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.35 : 1}
                      className="transition-all duration-200 cursor-pointer"
                      onMouseEnter={() => setHoveredId(seg.categoryId)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() =>
                        onSelectCategory(
                          selectedCategoryId === seg.categoryId ? "" : seg.categoryId
                        )
                      }
                    >
                      <title>
                        {`${seg.name}: ${formatIDR(seg.total)} (${seg.percentage}%)`}
                      </title>
                    </circle>
                  );
                })}
              </svg>

              {/* Center Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-7 pointer-events-none">
                <span className="text-xs font-medium text-slate-600 line-clamp-1">
                  {activeItem ? activeItem.name : "Total keluar"}
                </span>
                <span className="text-sm sm:text-base font-bold text-slate-900 tabular-nums mt-0.5">
                  {formatIDR(activeItem ? activeItem.total : totalExpense)}
                </span>
                {activeItem ? (
                  <span className="text-xs font-semibold text-slate-700 tabular-nums mt-0.5">
                    {activeItem.percentage}%
                  </span>
                ) : (
                  <span className="text-xs text-slate-500 mt-0.5">
                    {items.length} kategori
                  </span>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Klik kategori di bawah untuk menyaring daftar transaksi
            </p>
          </div>

          {/* Proportional Category Breakdown List */}
          <ul className="space-y-2.5" aria-label="Rincian pengeluaran per kategori">
            {items.map((item) => {
              const isSelected = selectedCategoryId === item.categoryId;
              return (
                <li key={item.categoryId}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onMouseEnter={() => setHoveredId(item.categoryId)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() =>
                      onSelectCategory(isSelected ? "" : item.categoryId)
                    }
                    className={`w-full text-left rounded-lg p-2.5 border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7A5F] ${
                      isSelected
                        ? "border-[#0D7A5F] bg-emerald-50/50"
                        : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-7 w-7 rounded-md flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: item.color }}
                        >
                          <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.count} transaksi
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-slate-900 tabular-nums">
                          {formatIDR(item.total)}
                        </p>
                        <p className="text-xs font-medium text-slate-600 tabular-nums">
                          {item.percentage}%
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(item.percentage, 2)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
