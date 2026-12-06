import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter")
    .max(60, "Nama maksimal 60 karakter"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email tidak valid"),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .max(100, "Password maksimal 100 karakter"),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const transactionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Judul transaksi wajib diisi")
    .max(120, "Judul maksimal 120 karakter"),
  amount: z.coerce
    .number({ message: "Nominal harus berupa angka" })
    .finite("Nominal tidak valid")
    .positive("Nominal harus lebih dari 0")
    .max(999_999_999_999, "Nominal terlalu besar"),
  type: z.enum(["INCOME", "EXPENSE"], {
    message: "Tipe transaksi harus INCOME atau EXPENSE",
  }),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  notes: z
    .string()
    .trim()
    .max(300, "Catatan maksimal 300 karakter")
    .optional()
    .nullable(),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama kategori minimal 2 karakter")
    .max(40, "Nama kategori maksimal 40 karakter"),
  type: z.enum(["INCOME", "EXPENSE"]),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Warna harus format hex (#RRGGBB)")
    .default("#0D7A5F"),
  icon: z.string().trim().min(1).max(32).default("tag"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type TransactionInput = z.infer<typeof transactionSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
