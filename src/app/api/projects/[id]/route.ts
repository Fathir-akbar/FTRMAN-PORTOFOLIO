import { NextResponse } from "next/server";
import { ensureProjectsSchema, getSql } from "@/lib/db";
import { canModifyGallery } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_IMAGE_CHARS = 3_334_000; // ~2,5 MB foto sebagai teks data URL

type ProjectRow = {
  id: number;
  name: string;
  description_id: string;
  description_en: string;
  image: string;
  link: string;
  tech: string;
  github: string;
};

function normalizeLink(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "";
  if (value.length > 2048) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

function normalizeGithub(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "";
  if (value.length > 2048) return null;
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

function rowToProject(row: ProjectRow) {
  return {
    id: row.id,
    name: row.name,
    descriptionId: row.description_id,
    descriptionEn: row.description_en || row.description_id,
    image: row.image,
    link: row.link,
    tech: row.tech
      ? row.tech
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [],
    github: row.github,
  };
}

function parseTech(raw: unknown): string {
  if (Array.isArray(raw)) {
    return raw
      .map((t) => String(t).trim())
      .filter(Boolean)
      .join(", ");
  }
  if (typeof raw === "string") {
    return raw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .join(", ");
  }
  return "";
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canModifyGallery())) return jsonError("Harus login dulu untuk mengubah.", 401);
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return jsonError("ID projek tidak valid.", 400);

  let body: {
    name?: unknown;
    description?: unknown;
    descriptionId?: unknown;
    descriptionEn?: unknown;
    image?: unknown;
    link?: unknown;
    tech?: unknown;
    github?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError("Data tidak valid.", 400);
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const descriptionId =
    typeof body.descriptionId === "string"
      ? body.descriptionId.trim()
      : typeof body.description === "string"
        ? body.description.trim()
        : "";
  const descriptionEn =
    typeof body.descriptionEn === "string" ? body.descriptionEn.trim() : descriptionId;
  const image = typeof body.image === "string" ? body.image : "";
  const link = normalizeLink(typeof body.link === "string" ? body.link : "");
  const github = normalizeGithub(typeof body.github === "string" ? body.github : "");
  const tech = parseTech(body.tech);

  if (!name) return jsonError("Isi nama projek dulu.", 400);
  if (!image.startsWith("data:image/")) return jsonError("Foto harus berupa gambar.", 400);
  if (image.length > MAX_IMAGE_CHARS) return jsonError("Foto terlalu besar. Pakai foto di bawah 2,5 MB.", 400);
  if (link === null) return jsonError("URL projek tidak valid.", 400);
  if (github === null) return jsonError("URL GitHub tidak valid.", 400);

  try {
    await ensureProjectsSchema();
    const sql = getSql();
    const rows = (await sql`
      UPDATE portfolio_projects
      SET name = ${name}, description_id = ${descriptionId}, description_en = ${descriptionEn},
          image = ${image}, link = ${link}, tech = ${tech}, github = ${github}
      WHERE id = ${id}
      RETURNING id, name, description_id, description_en, image, link, tech, github
    `) as ProjectRow[];
    if (rows.length === 0) return jsonError("Projek tidak ditemukan.", 404);
    const allRows = (await sql`
      SELECT id, name, description_id, description_en, image, link, tech, github
      FROM portfolio_projects
      ORDER BY created_at DESC, id DESC
    `) as ProjectRow[];
    return NextResponse.json({ project: rowToProject(rows[0]), projects: allRows.map(rowToProject) });
  } catch (error) {
    console.error("PATCH /api/projects/[id] gagal:", error);
    return jsonError("Gagal mengubah projek. Coba lagi.", 500);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canModifyGallery())) return jsonError("Harus login dulu untuk menghapus.", 401);
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return jsonError("ID projek tidak valid.", 400);

  try {
    await ensureProjectsSchema();
    const sql = getSql();
    const rows = (await sql`
      DELETE FROM portfolio_projects WHERE id = ${id} RETURNING id
    `) as { id: number }[];
    if (rows.length === 0) return jsonError("Projek tidak ditemukan.", 404);
    const allRows = (await sql`
      SELECT id, name, description_id, description_en, image, link, tech, github
      FROM portfolio_projects
      ORDER BY created_at DESC, id DESC
    `) as ProjectRow[];
    return NextResponse.json({ ok: true, projects: allRows.map(rowToProject) });
  } catch (error) {
    console.error("DELETE /api/projects/[id] gagal:", error);
    return jsonError("Gagal menghapus projek. Coba lagi.", 500);
  }
}
