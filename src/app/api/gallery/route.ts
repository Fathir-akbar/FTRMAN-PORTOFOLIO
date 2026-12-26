import { NextResponse } from "next/server";
import { ensureGallerySchema, getSql } from "@/lib/db";
import { canModifyGallery } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_IMAGE_CHARS = 2_000_100; // ~1,5 MB foto sebagai teks data URL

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

export async function GET() {
  try {
    await ensureGallerySchema();
    const sql = getSql();
    const rows = (await sql`
      SELECT id, name, tag, image, link, tools
      FROM gallery_projects
      ORDER BY created_at DESC, id DESC
    `) as GalleryRow[];
    return NextResponse.json({ projects: rows.map(rowToGallery) });
  } catch (error) {
    console.error("GET /api/gallery gagal:", error);
    return jsonError("Database galeri belum bisa dibaca. Coba lagi nanti.", 500);
  }
}

export async function POST(request: Request) {
  if (!(await canModifyGallery())) {
    return jsonError("Harus login dulu untuk upload.", 401);
  }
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
  if (image.length > MAX_IMAGE_CHARS) return jsonError("Foto terlalu besar. Pakai foto di bawah 1,5 MB.", 400);

  try {
    await ensureGallerySchema();
    const sql = getSql();
    const rows = (await sql`
      INSERT INTO gallery_projects (name, tag, image, link, tools)
      VALUES (${name}, ${tag}, ${image}, ${link}, ${tools})
      RETURNING id, name, tag, image, link, tools
    `) as GalleryRow[];
    return NextResponse.json({ project: rowToGallery(rows[0]) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/gallery gagal:", error);
    return jsonError("Gagal menyimpan ke database. Coba lagi.", 500);
  }
}
