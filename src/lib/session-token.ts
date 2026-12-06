import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "saku_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export type SessionPayload = {
  userId: string;
  exp?: number;
};

function getEncodedSecret(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ??
    (process.env.NODE_ENV === "production"
      ? ""
      : "saku-dev-fallback-secret-key-min-32-chars");

  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET environment variable must be set (min 16 chars).");
  }

  return new TextEncoder().encode(secret);
}

export async function signSessionToken(userId: string): Promise<string> {
  const key = getEncodedSecret();
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key);
}

export async function verifySessionToken(
  token: string | undefined
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const key = getEncodedSecret();
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
    });
    if (typeof payload.userId !== "string" || !payload.userId) {
      return null;
    }
    return {
      userId: payload.userId,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}
