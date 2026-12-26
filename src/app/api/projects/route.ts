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

export async function GET() {
  try {
    await ensureProjectsSchema();
    const sql = getSql();
    const rows = (await sql`
      SELECT id, name, description_id, description_en, image, link, tech, github
      FROM portfolio_projects
      ORDER BY created_at DESC, id DESC
    `) as ProjectRow[];
    return NextResponse.json({ projects: rows.map(rowToProject) });
  } catch (error) {
    console.error("GET /api/projects gagal:", error);
    return jsonError("Database projek belum bisa dibaca. Coba lagi nanti.", 500);
  }
}

export async function POST(request: Request) {
  if (!(await canModifyGallery())) {
    return jsonError("Harus login dulu untuk upload.", 401);
  }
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
      INSERT INTO portfolio_projects (name, description_id, description_en, image, link, tech, github)
      VALUES (${name}, ${descriptionId}, ${descriptionEn}, ${image}, ${link}, ${tech}, ${github})
      RETURNING id, name, description_id, description_en, image, link, tech, github
    `) as ProjectRow[];
    const allRows = (await sql`
      SELECT id, name, description_id, description_en, image, link, tech, github
      FROM portfolio_projects
      ORDER BY created_at DESC, id DESC
    `) as ProjectRow[];
    return NextResponse.json(
      { project: rowToProject(rows[0]), projects: allRows.map(rowToProject) },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/projects gagal:", error);
    return jsonError("Gagal menyimpan ke database. Coba lagi.", 500);
  }
}
