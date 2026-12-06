import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Saku — Catatan Keuangan Pribadi",
  description:
    "Catat pemasukan dan pengeluaran harian, kelola kategori, dan pantau ringkasan arus kas pribadi secara terstruktur.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${plusJakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F8FAFC] text-[#0F172A] font-sans selection:bg-[#0D7A5F]/15 selection:text-[#0D7A5F]">
        {children}
      </body>
    </html>
  );
}
