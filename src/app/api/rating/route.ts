import { NextResponse } from "next/server";
import { ensureRatingSchema, getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  try {
    await ensureRatingSchema();
    const sql = getSql();
    const rows = (await sql`
      SELECT COALESCE(AVG(stars), 0)::float AS average, COUNT(*)::int AS count
      FROM ratings
    `) as { average: number; count: number }[];
    const row = rows[0] ?? { average: 0, count: 0 };
    return NextResponse.json({ average: Number(row.average) || 0, count: Number(row.count) || 0 });
  } catch (error) {
    console.error("GET /api/rating gagal:", error);
    return jsonError("Rating belum bisa dibaca. Coba lagi nanti.", 500);
  }
}

export async function POST(request: Request) {
  let body: { stars?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError("Data tidak valid.", 400);
  }
  const stars = Number(body.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return jsonError("Rating harus 1-5 bintang.", 400);
  }
  try {
    await ensureRatingSchema();
    const sql = getSql();
    await sql`INSERT INTO ratings (stars) VALUES (${stars})`;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/rating gagal:", error);
    return jsonError("Gagal menyimpan rating. Coba lagi.", 500);
  }
}