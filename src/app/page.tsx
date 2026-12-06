import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/finance-queries";
import { getRecentMonthOptions } from "@/lib/format";
import { DashboardClient } from "@/components/dashboard-client";

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="h-16 bg-white border-b border-slate-200" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-32 rounded-xl bg-white border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-96 rounded-xl bg-white border border-slate-200 animate-pulse" />
          <div className="lg:col-span-7 h-96 rounded-xl bg-white border border-slate-200 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

async function DashboardLoader() {
  const user = await requireUser();

  let initialData = null;
  try {
    initialData = await getDashboardData(user.id);
  } catch (error) {
    console.error("Failed to load dashboard:", error);
  }

  if (!initialData) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-[#F8FAFC]">
        <div className="max-w-md w-full rounded-xl bg-white border border-slate-200 p-6 space-y-3">
          <h1 className="text-lg font-bold text-slate-900">
            Koneksi Database Belum Siap
          </h1>
          <p className="text-sm text-slate-600">
            Pastikan layanan PostgreSQL sudah berjalan dan skema database telah
            diterapkan dengan <code className="text-slate-900">npx prisma db push</code>.
          </p>
        </div>
      </main>
    );
  }

  const monthOptions = getRecentMonthOptions(12);

  return (
    <DashboardClient
      user={user}
      initialData={initialData}
      monthOptions={monthOptions}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardLoader />
    </Suspense>
  );
}
