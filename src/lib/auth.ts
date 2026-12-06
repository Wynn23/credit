import "server-only";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { getSession } from "./session";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
};

export async function getOptionalUser(): Promise<AuthUser | null> {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      name: true,
      email: true,
    },
  });

  return user ?? null;
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getOptionalUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}
