export type GalleryProject = {
  name: string;
  tag: string;
  tagEn?: string;
  image: string;
  link: string;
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

export function loadUploadedProjects(): GalleryProject[] {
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
  const items = [...loadUploadedProjects(), project];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function deleteUploadedProject(index: number): void {
  if (typeof window === "undefined") return;
  const items = loadUploadedProjects().filter((_, i) => i !== index);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function updateUploadedProject(index: number, project: GalleryProject): void {
  if (typeof window === "undefined") return;
  const items = loadUploadedProjects().map((item, i) => (i === index ? project : item));
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}
