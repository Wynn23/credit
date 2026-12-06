"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Wallet } from "lucide-react";

type AuthFormProps = {
  mode: "login" | "register";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isLogin = mode === "login";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
      const payload = isLogin ? { email, password } : { name, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Autentikasi gagal. Periksa kembali data Anda.");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server. Pastikan server dan database aktif.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCredentials() {
    setEmail("demo@sakuku.id");
    setPassword("Demo1234!");
    setError(null);
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Left Editorial Ledger Preview */}
      <aside className="hidden lg:flex lg:col-span-6 bg-[#0F172A] text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#0D7A5F] text-white flex items-center justify-center">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="block text-lg font-bold tracking-tight">Saku</span>
            <span className="block text-xs text-slate-400">
              Catatan Keuangan Pribadi
            </span>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Buku kas harian yang rapi untuk pemasukan, pengeluaran, dan porsi kategori.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Pantau ke mana perginya uang Anda setiap bulan, kelola transaksi harian tanpa
            rumit, dan lihat distribusi pengeluaran secara langsung.
          </p>

          {/* Ledger Preview Sample */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <div className="flex items-baseline justify-between border-b border-slate-800 pb-3">
              <span className="text-xs font-medium text-slate-400">
                Contoh Ringkasan Bulanan
              </span>
              <span className="text-base font-bold text-emerald-400 tabular-nums">
                + Rp 11.155.000
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Tagihan &amp; Utilitas</span>
                <span className="text-slate-200 tabular-nums font-medium">
                  29% · Rp 785.000
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-rose-500 w-[29%]" />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-300">Belanja Harian</span>
                <span className="text-slate-200 tabular-nums font-medium">
                  20% · Rp 540.000
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-violet-500 w-[20%]" />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-300">Makanan &amp; Minuman</span>
                <span className="text-slate-200 tabular-nums font-medium">
                  17% · Rp 465.000
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-amber-500 w-[17%]" />
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Data tersimpan aman di PostgreSQL dengan sesi HTTP-only cookie.
        </p>
      </aside>

      {/* Right Auth Form */}
      <main className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[#0D7A5F] text-white flex items-center justify-center">
              <Wallet className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <span className="text-base font-bold text-slate-900">Saku</span>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {isLogin ? "Masuk ke akun Anda" : "Buat akun baru"}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {isLogin
                ? "Kelola catatan pemasukan dan pengeluaran pribadi Anda."
                : "Daftar gratis dan mulai catat keuangan Anda dalam hitungan detik."}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Email
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={isLogin ? 1 : 8}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isLogin ? "Masukkan password" : "Minimal 8 karakter"}
                  className="w-full rounded-lg border border-slate-300 pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0D7A5F] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#095C47] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? "Memproses..."
                : isLogin
                  ? "Masuk ke Saku"
                  : "Buat Akun"}
            </button>
          </form>

          {isLogin && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                <p className="font-medium text-slate-800">Akun Demo (setelah seed)</p>
                <p>demo@sakuku.id · Demo1234!</p>
              </div>
              <button
                type="button"
                onClick={fillDemoCredentials}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                Isi otomatis
              </button>
            </div>
          )}

          <p className="text-center text-sm text-slate-600">
            {isLogin ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
            <Link
              href={isLogin ? "/register" : "/login"}
              className="font-semibold text-[#0D7A5F] hover:underline"
            >
              {isLogin ? "Daftar sekarang" : "Masuk di sini"}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
