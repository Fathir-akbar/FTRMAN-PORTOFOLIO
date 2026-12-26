export type UploadedProject = {
  id?: number;
  name: string;
  descriptionId: string;
  descriptionEn: string;
  image: string;
  link: string;
  tech: string[];
  github?: string;
};

const CACHE_KEY = "ftrman:portfolio-upload-cache-v1";

// Cache di level modul + localStorage supaya projek portofolio langsung
// tampil saat jendela Projek dibuka, tanpa menunggu jaringan.
let sharedCache: UploadedProject[] | null = null;

function normalizeProjects(raw: unknown): UploadedProject[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter(
    (item): item is UploadedProject =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as UploadedProject).name === "string" &&
      typeof (item as UploadedProject).image === "string",
  );
}

function readStoredCache(): UploadedProject[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return normalizeProjects(JSON.parse(raw));
  } catch {
    return null;
  }
}

function saveCache(items: UploadedProject[]) {
  sharedCache = items;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(items));
  } catch {
    // Abaikan jika quota penuh; cache modul tetap berlaku.
  }
}

/** Daftar projek portofolio terakhir yang sudah diketahui (sinkron, tanpa jaringan). */
export function getCachedUploadedProjects(): UploadedProject[] {
  if (sharedCache === null) {
    sharedCache = readStoredCache() ?? [];
  }
  return sharedCache;
}

type ProjectsApiResult =
  | { ok: true; projects: UploadedProject[] }
  | { ok: false; error: string };

async function callProjectsApi(path: string, init?: RequestInit): Promise<ProjectsApiResult> {
  const res = await fetch(path, init);
  const data = (await res.json().catch(() => ({}))) as { error?: string; projects?: UploadedProject[] };
  if (!res.ok) return { ok: false, error: data.error || "Gagal menyimpan. Coba lagi." };
  // Selalu baca ulang dari DB agar data terbaru.
  const fresh = await loadUploadedProjects().catch(() => [] as UploadedProject[]);
  const fromResponse = normalizeProjects(data.projects);
  if (fromResponse) saveCache(fromResponse);
  return { ok: true, projects: fromResponse ?? fresh };
}

export async function loadUploadedProjects(): Promise<UploadedProject[]> {
  try {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { projects?: unknown };
    const items = normalizeProjects(data.projects);
    if (!items) return [];
    saveCache(items);
    return items;
  } catch {
    return [];
  }
}

export async function createUploadedProject(project: UploadedProject): Promise<ProjectsApiResult> {
  return callProjectsApi("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(project),
  });
}

export async function updateSharedProject(id: number, project: UploadedProject): Promise<ProjectsApiResult> {
  return callProjectsApi(`/api/projects/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(project),
  });
}

export async function deleteSharedProject(id: number): Promise<ProjectsApiResult> {
  return callProjectsApi(`/api/projects/${id}`, { method: "DELETE" });
}
