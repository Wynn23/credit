import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { transactionSchema } from "@/lib/validators";
import { serializeTransaction } from "@/lib/finance-queries";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getOptionalUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = transactionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid" },
      { status: 400 }
    );
  }

  const existing = await prisma.transaction.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Transaksi tidak ditemukan" },
      { status: 404 }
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

  const updated = await prisma.transaction.update({
    where: { id: existing.id },
    data: {
      title,
      amount: Math.round(amount),
      type,
      categoryId,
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

  return NextResponse.json({ transaction: serializeTransaction(updated) });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getOptionalUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  }

  const { id } = await context.params;

  const deleted = await prisma.transaction.deleteMany({
    where: {
      id,
      userId: user.id,
    },
  });

  if (deleted.count === 0) {
    return NextResponse.json(
      { error: "Transaksi tidak ditemukan" },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
