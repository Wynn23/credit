import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";

export async function GET() {
  const user = await getOptionalUser();
  if (!user) {
    return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
  }
  return NextResponse.json({ user });
}
