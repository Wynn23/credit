import { NextRequest, NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { transactionSchema } from "@/lib/validators";
import { getDashboardData, serializeTransaction } from "@/lib/finance-queries";

export async function GET(request: NextRequest) {
  const user = await getOptionalUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const data = await getDashboardData(user.id, {
    month: params.get("month"),
    type: params.get("type"),
    categoryId: params.get("categoryId"),
    search: params.get("search"),
  });

  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const user = await getOptionalUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = transactionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid" },
      { status: 400 }
    );
  }

  const { title, amount, type, categoryId, date, notes } = parsed.data;

  const category = await prisma.category.findFirst({
    where: {
      id: categoryId,
      userId: user.id,
      type,
    },
    select: { id: true },
  });

  if (!category) {
    return NextResponse.json(
      { error: "Kategori tidak ditemukan atau tidak sesuai dengan tipe transaksi" },
      { status: 400 }
    );
  }

  const transaction = await prisma.transaction.create({
    data: {
      userId: user.id,
      categoryId,
      type,
      title,
      amount: Math.round(amount),
      date: new Date(`${date}T12:00:00.000Z`),
      notes: notes || null,
    },
    include: {
      category: {
        select: {
          id: true,
          name: true,
          type: true,
          color: true,
          icon: true,
        },
      },
    },
  });

  return NextResponse.json(
    { transaction: serializeTransaction(transaction) },
    { status: 201 }
  );
}
