import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "ftrman_admin";

function getPassword(): string {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("ADMIN_PASSWORD belum diatur");
  return password;
}

function getUsername(): string {
  return process.env.ADMIN_USERNAME || "FTRMAN";
}

function getSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error("ADMIN_SESSION_SECRET belum diatur");
  return secret;
}

/** Token sesi = HMAC(secret, password). Tanpa password asli orang tak bisa buat token ini. */
export function createSessionToken(): string {
  return createHmac("sha256", getSecret()).update(`admin:${getPassword()}`).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function checkCredentials(username: string, password: string): boolean {
  return safeEqual(username.trim().toUpperCase(), getUsername().toUpperCase()) && safeEqual(password, getPassword());
}

export function isValidSessionToken(token?: string | null): boolean {
  if (!token) return false;
  try {
    return safeEqual(token, createSessionToken());
  } catch {
    return false;
  }
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return isValidSessionToken(store.get(ADMIN_COOKIE)?.value);
}
