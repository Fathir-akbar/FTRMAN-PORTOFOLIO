import { NextResponse } from "next/server";
import { GATE_PATH, PIN_COOKIE, checkPin, createPinToken, isPinSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ entered: await isPinSession(), gate: GATE_PATH });
}

export async function POST(request: Request) {
  let body: { pin?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  const pin = typeof body.pin === "string" ? body.pin : "";
  if (!checkPin(pin)) {
    return NextResponse.json({ error: "Kode salah." }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(PIN_COOKIE, createPinToken(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 hari
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PIN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
