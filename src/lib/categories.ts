export type DefaultCategorySeed = {
  name: string;
  type: "INCOME" | "EXPENSE";
  color: string;
  icon: string;
};

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  // Expense categories
  { name: "Makanan & Minuman", type: "EXPENSE", color: "#D97706", icon: "utensils" },
  { name: "Transportasi", type: "EXPENSE", color: "#2563EB", icon: "car" },
  { name: "Tagihan & Utilitas", type: "EXPENSE", color: "#DC2626", icon: "receipt" },
  { name: "Belanja Harian", type: "EXPENSE", color: "#7C3AED", icon: "shopping-bag" },
  { name: "Kesehatan", type: "EXPENSE", color: "#059669", icon: "heart-pulse" },
  { name: "Hiburan", type: "EXPENSE", color: "#DB2777", icon: "film" },
  { name: "Pendidikan", type: "EXPENSE", color: "#0284C7", icon: "book-open" },
  { name: "Lainnya", type: "EXPENSE", color: "#475569", icon: "ellipsis" },

  // Income categories
  { name: "Gaji", type: "INCOME", color: "#0D7A5F", icon: "briefcase" },
  { name: "Bonus & Tunjangan", type: "INCOME", color: "#16A34A", icon: "sparkles" },
  { name: "Freelance", type: "INCOME", color: "#0F766E", icon: "laptop" },
  { name: "Investasi", type: "INCOME", color: "#0369A1", icon: "trending-up" },
  { name: "Pemasukan Lain", type: "INCOME", color: "#64748B", icon: "wallet" },
];
