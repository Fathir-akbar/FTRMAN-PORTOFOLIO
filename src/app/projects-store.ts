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

type ProjectsApiResult =
  | { ok: true; projects: UploadedProject[] }
  | { ok: false; error: string };

async function callProjectsApi(path: string, init?: RequestInit): Promise<ProjectsApiResult> {
  const res = await fetch(path, init);
  const data = (await res.json().catch(() => ({}))) as { error?: string; projects?: UploadedProject[] };
  if (!res.ok) return { ok: false, error: data.error || "Gagal menyimpan. Coba lagi." };
  // Selalu baca ulang dari DB agar data terbaru.
  const fresh = await loadUploadedProjects().catch(() => [] as UploadedProject[]);
  return { ok: true, projects: Array.isArray(data.projects) ? data.projects : fresh };
}

export async function loadUploadedProjects(): Promise<UploadedProject[]> {
  try {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { projects?: UploadedProject[] };
    if (!Array.isArray(data.projects)) return [];
    return data.projects.filter(
      (item) =>
        typeof item?.name === "string" &&
        typeof item?.image === "string",
    );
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
