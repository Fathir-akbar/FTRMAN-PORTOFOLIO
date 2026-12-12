import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "ftrman_admin";
export const PIN_COOKIE = "ftrman_pin";
export const GATE_PATH = "/donotenterkhususftrman";

export function getPin(): string {
  const pin = process.env.SECRET_GALLERY_PIN;
  if (!pin) throw new Error("SECRET_GALLERY_PIN belum diatur");
  return pin;
}

export function createPinToken(): string {
  return createHmac("sha256", getSecret()).update(`pin:${getPin()}`).digest("hex");
}

export function checkPin(pin: string): boolean {
  try {
    return safeEqual(pin.trim(), getPin());
  } catch {
    return false;
  }
}

export function isValidPinToken(token?: string | null): boolean {
  if (!token) return false;
  try {
    return safeEqual(token, createPinToken());
  } catch {
    return false;
  }
}

export async function isPinSession(): Promise<boolean> {
  const store = await cookies();
  return isValidPinToken(store.get(PIN_COOKIE)?.value);
}

export async function canModifyGallery(): Promise<boolean> {
  const store = await cookies();
  return (
    isValidSessionToken(store.get(ADMIN_COOKIE)?.value) ||
    isValidPinToken(store.get(PIN_COOKIE)?.value)
  );
}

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
