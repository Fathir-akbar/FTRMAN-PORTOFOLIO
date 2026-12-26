import { NextResponse } from "next/server";
import { ensureGallerySchema, getSql } from "@/lib/db";
import { canModifyGallery } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_IMAGE_CHARS = 3_334_000; // ~2,5 MB foto sebagai teks data URL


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

type GalleryRow = {
  id: number;
  name: string;
  tag: string;
  image: string;
  link: string;
  tools: string;
};

function parseTools(raw: unknown): string {
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t).trim()).filter(Boolean).join(", ");
  }
  if (typeof raw === "string") {
    return raw.split(",").map((t) => t.trim()).filter(Boolean).join(", ");
  }
  return "";
}

function rowToGallery(row: GalleryRow) {
  return {
    id: row.id,
    name: row.name,
    tag: row.tag,
    image: row.image,
    link: row.link,
    tools: row.tools ? row.tools.split(",").map((t) => t.trim()).filter(Boolean) : [],
  };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canModifyGallery())) return jsonError("Harus login dulu untuk mengubah.", 401);
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return jsonError("ID projek tidak valid.", 400);

  let body: { name?: unknown; tag?: unknown; image?: unknown; link?: unknown; tools?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError("Data tidak valid.", 400);
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const tag = typeof body.tag === "string" ? body.tag.trim() : "";
  const image = typeof body.image === "string" ? body.image : "";
  const link = normalizeLink(typeof body.link === "string" ? body.link : "");
  const tools = parseTools(body.tools);
  if (!link) return jsonError("Isi URL projek yang benar dulu, contoh https://contoh.com.", 400);
  if (!name) return jsonError("Isi nama projek dulu.", 400);
  if (!tag) return jsonError("Isi deskripsi singkat dulu.", 400);
  if (!tools) return jsonError("Isi tools yang dipakai dulu.", 400);
  if (!image.startsWith("data:image/")) return jsonError("Foto harus berupa gambar.", 400);
  if (image.length > MAX_IMAGE_CHARS) return jsonError("Foto terlalu besar. Pakai foto di bawah 2,5 MB.", 400);

  try {
    await ensureGallerySchema();
    const sql = getSql();
    const rows = (await sql`
      UPDATE gallery_projects
      SET name = ${name}, tag = ${tag}, image = ${image}, link = ${link}, tools = ${tools}
      WHERE id = ${id}
      RETURNING id, name, tag, image, link, tools
    `) as GalleryRow[];
    if (rows.length === 0) return jsonError("Projek tidak ditemukan.", 404);
    return NextResponse.json({ project: rowToGallery(rows[0]) });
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
