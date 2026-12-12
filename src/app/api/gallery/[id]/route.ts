import { NextResponse } from "next/server";
import { ensureGallerySchema, getSql } from "@/lib/db";
import { canModifyGallery } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_IMAGE_CHARS = 2_000_100;


function normalizeLink(raw: string): string | null {
  const value = raw.trim();
  if (!value || value.length > 2048) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canModifyGallery())) return jsonError("Harus login dulu untuk mengubah.", 401);
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return jsonError("ID projek tidak valid.", 400);

  let body: { name?: unknown; tag?: unknown; image?: unknown; link?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError("Data tidak valid.", 400);
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const tag = typeof body.tag === "string" ? body.tag.trim() : "";
  const image = typeof body.image === "string" ? body.image : "";
  const link = normalizeLink(typeof body.link === "string" ? body.link : "");
  if (!link) return jsonError("Isi URL projek yang benar dulu, contoh https://contoh.com.", 400);
  if (!name) return jsonError("Isi nama projek dulu.", 400);
  if (!tag) return jsonError("Isi deskripsi singkat dulu.", 400);
  if (!image.startsWith("data:image/")) return jsonError("Foto harus berupa gambar.", 400);
  if (image.length > MAX_IMAGE_CHARS) return jsonError("Foto terlalu besar. Pakai foto di bawah 1,5 MB.", 400);

  try {
    await ensureGallerySchema();
    const sql = getSql();
    const rows = (await sql`
      UPDATE gallery_projects
      SET name = ${name}, tag = ${tag}, image = ${image}, link = ${link}
      WHERE id = ${id}
      RETURNING id, name, tag, image, link
    `) as { id: number }[];
    if (rows.length === 0) return jsonError("Projek tidak ditemukan.", 404);
    return NextResponse.json({ project: rows[0] });
  } catch (error) {
    console.error("PATCH /api/gallery/[id] gagal:", error);
    return jsonError("Gagal mengubah projek. Coba lagi.", 500);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canModifyGallery())) return jsonError("Harus login dulu untuk menghapus.", 401);
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return jsonError("ID projek tidak valid.", 400);

  try {
    await ensureGallerySchema();
    const sql = getSql();
    const rows = (await sql`
      DELETE FROM gallery_projects WHERE id = ${id} RETURNING id
    `) as { id: number }[];
    if (rows.length === 0) return jsonError("Projek tidak ditemukan.", 404);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/gallery/[id] gagal:", error);
    return jsonError("Gagal menghapus projek. Coba lagi.", 500);
  }
}
