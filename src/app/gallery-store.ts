export type GalleryProject = {
  id?: number;
  name: string;
  tag: string;
  tagEn?: string;
  image: string;
  link: string;
  tools?: string[];
};

export const DEFAULT_GALLERY_ITEMS: GalleryProject[] = [
  {
    name: "Space",
        tag: "Landing page bertema angkasa",
    tagEn: "Space-themed landing page",
    image: "/images/space.png",
    link: "https://fathir-tugas-frontend-8.netlify.app/",
  },
  {
    name: "Tic Tac Toe",
        tag: "Game klasik di browser",
    tagEn: "Classic browser game",
    image: "/images/tiktak.png",
    link: "https://tic-tac-toe-fathir-tugas.netlify.app/",
  },
  {
    name: "Bakery",
        tag: "Website toko roti",
    tagEn: "Bakery website",
    image: "/images/bakery.png",
    link: "https://tugas-frontend-11-12.netlify.app/",
  },
  {
    name: "Kucing",
        tag: "Galeri kucing",
    tagEn: "Cat gallery",
    image: "/images/kucing.png",
    link: "https://fathir-akbar-tugas-11-b.netlify.app/",
  },
  {
    name: "Orins",
        tag: "Company profile",
    tagEn: "Company profile",
    image: "/images/orins.png",
    link: "https://orins-company-profile.vercel.app/",
  },
];

const STORAGE_KEY = "ftrman:gallery-uploads";
const CACHE_KEY = "ftrman:gallery-upload-cache-v1";

// Cache di level modul + localStorage supaya projek hasil upload langsung
// tampil saat Galeri Web / jendela Projek dibuka, tanpa menunggu jaringan.
let sharedCache: GalleryProject[] | null = null;

function normalizeGalleryItems(raw: unknown): GalleryProject[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter(
    (item): item is GalleryProject =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as GalleryProject).name === "string" &&
      typeof (item as GalleryProject).tag === "string" &&
      typeof (item as GalleryProject).image === "string",
  );
}

function readStoredCache(): GalleryProject[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return normalizeGalleryItems(JSON.parse(raw));
  } catch {
    return null;
  }
}

function saveCache(items: GalleryProject[]) {
  sharedCache = items;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(items));
  } catch {
    // Abaikan jika quota penuh; cache modul tetap berlaku.
  }
}

/** Daftar projek upload terakhir yang sudah diketahui (sinkron, tanpa jaringan). */
export function getCachedUploadedProjects(): GalleryProject[] {
  if (sharedCache === null) {
    sharedCache = readStoredCache() ?? [];
  }
  return sharedCache;
}

/**
 * Baca projek hasil upload dari database bersama (/api/gallery).
 * Semua pengunjung membaca data yang sama, jadi upload kamu
 * langsung terlihat oleh orang lain.
 */
export async function loadUploadedProjects(): Promise<GalleryProject[]> {
  try {
    const res = await fetch("/api/gallery", { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { projects?: unknown };
    const items = normalizeGalleryItems(data.projects);
    if (!items) return [];
    saveCache(items);
    return items;
  } catch {
    return [];
  }
}

/** Projek lama dari localStorage browser ini (sebelum ada database bersama). */
export function loadLegacyLocalProjects(): GalleryProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GalleryProject =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as GalleryProject).name === "string" &&
        typeof (item as GalleryProject).tag === "string" &&
        typeof (item as GalleryProject).image === "string" &&
        (item as GalleryProject).image.startsWith("data:image/"),
    );
  } catch {
    return [];
  }
}

export function saveUploadedProject(project: GalleryProject): void {
  if (typeof window === "undefined") return;
  const items = [...loadLegacyLocalProjects(), project];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function deleteUploadedProject(index: number): void {
  if (typeof window === "undefined") return;
  const items = loadLegacyLocalProjects().filter((_, i) => i !== index);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function updateUploadedProject(index: number, project: GalleryProject): void {
  if (typeof window === "undefined") return;
  const items = loadLegacyLocalProjects().map((item, i) => (i === index ? project : item));
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

// ===== API bersama (database) =====

type GalleryApiResult = { ok: true; projects: GalleryProject[] } | { ok: false; error: string };

async function callGalleryApi(path: string, init?: RequestInit): Promise<GalleryApiResult> {
  const res = await fetch(path, init);
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  const projects = await loadUploadedProjects().catch(() => [] as GalleryProject[]);
  if (!res.ok) return { ok: false, error: data.error || "Gagal menyimpan. Coba lagi." };
  return { ok: true, projects };
}

export async function createUploadedProject(project: GalleryProject): Promise<GalleryApiResult> {
  return callGalleryApi("/api/gallery", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(project),
  });
}

export async function updateSharedProject(id: number, project: GalleryProject): Promise<GalleryApiResult> {
  return callGalleryApi(`/api/gallery/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(project),
  });
}

export async function deleteSharedProject(id: number): Promise<GalleryApiResult> {
  return callGalleryApi(`/api/gallery/${id}`, { method: "DELETE" });
}
