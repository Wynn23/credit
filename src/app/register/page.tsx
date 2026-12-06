import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getOptionalUser } from "@/lib/auth";

async function RegisterGate() {
  try {
    const user = await getOptionalUser();
    if (user) {
      redirect("/");
    }
  } catch {
    // Allow register page to render cleanly even if database is unreachable
  }

  return <AuthForm mode="register" />;
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-600">
          Memuat halaman pendaftaran...
        </div>
      }
    >
      <RegisterGate />
    </Suspense>
  );
}
