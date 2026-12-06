import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_CATEGORIES } from "../src/lib/categories";

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d;
}

function startOfCurrentMonthPlusDays(dayOffset: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), Math.min(dayOffset, 28), 12, 0, 0));
}

async function main() {
  const demoEmail = "demo@sakuku.id";
  const passwordHash = await bcrypt.hash("Demo1234!", 10);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: { name: "Raka Pratama" },
    create: {
      name: "Raka Pratama",
      email: demoEmail,
      passwordHash,
    },
  });

  for (const cat of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: {
        userId_name_type: {
          userId: user.id,
          name: cat.name,
          type: cat.type,
        },
      },
      update: { color: cat.color, icon: cat.icon },
      create: {
        userId: user.id,
        name: cat.name,
        type: cat.type,
        color: cat.color,
        icon: cat.icon,
      },
    });
  }

  const categories = await prisma.category.findMany({
    where: { userId: user.id },
  });

  const findCat = (name: string, type: "INCOME" | "EXPENSE") => {
    const found = categories.find((c) => c.name === name && c.type === type);
    if (!found) throw new Error(`Missing category ${name}`);
    return found.id;
  };

  const existingCount = await prisma.transaction.count({
    where: { userId: user.id },
  });

  if (existingCount === 0) {
    await prisma.transaction.createMany({
      data: [
        {
          userId: user.id,
          categoryId: findCat("Gaji", "INCOME"),
          type: "INCOME",
          title: "Gaji Bulanan",
          amount: 11500000,
          date: startOfCurrentMonthPlusDays(1),
          notes: "Gaji pokok bulan berjalan",
        },
        {
          userId: user.id,
          categoryId: findCat("Freelance", "INCOME"),
          type: "INCOME",
          title: "Desain Landing Page Klien",
          amount: 2400000,
          date: startOfCurrentMonthPlusDays(4),
          notes: "Termin pelunasan proyek web",
        },
        {
          userId: user.id,
          categoryId: findCat("Tagihan & Utilitas", "EXPENSE"),
          type: "EXPENSE",
          title: "Listrik & Internet Rumah",
          amount: 785000,
          date: startOfCurrentMonthPlusDays(2),
          notes: "Token PLN + WiFi bulanan",
        },
        {
          userId: user.id,
          categoryId: findCat("Makanan & Minuman", "EXPENSE"),
          type: "EXPENSE",
          title: "Belanja Bahan Masak & Kopi",
          amount: 465000,
          date: startOfCurrentMonthPlusDays(3),
          notes: "Stok minggu pertama",
        },
        {
          userId: user.id,
          categoryId: findCat("Transportasi", "EXPENSE"),
          type: "EXPENSE",
          title: "Isi Bensin & Tol",
          amount: 320000,
          date: daysAgo(3),
          notes: "Perjalanan kantor minggu ini",
        },
        {
          userId: user.id,
          categoryId: findCat("Belanja Harian", "EXPENSE"),
          type: "EXPENSE",
          title: "Kebutuhan Rumah Tangga",
          amount: 540000,
          date: daysAgo(2),
          notes: "Sabun, tisu, dan perlengkapan dapur",
        },
        {
          userId: user.id,
          categoryId: findCat("Kesehatan", "EXPENSE"),
          type: "EXPENSE",
          title: "Vitamin & Pemeriksaan Gigi",
          amount: 420000,
          date: daysAgo(1),
          notes: "Kontrol rutin 6 bulanan",
        },
        {
          userId: user.id,
          categoryId: findCat("Hiburan", "EXPENSE"),
          type: "EXPENSE",
          title: "Tiket Bioskop & Langganan Musik",
          amount: 215000,
          date: daysAgo(0),
          notes: "Akhir pekan bersama teman",
        },
      ],
    });
  }

  console.log(`Seed selesai untuk akun demo: ${demoEmail}`);
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
