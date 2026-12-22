export type AppId =
  | "home"
  | "about"
  | "projects"
  | "skills"
  | "experience"
  | "contact"
  | "games"
  | "resume"
  | "game";

export type AppDef = {
  id: AppId;
  name: { id: string; en: string };
  accent: string; // gradient for the icon tile
  defaultSize: { width: number; height: number };
  inDock: boolean;
  onDesktop: boolean;
  keywords: string[];
};

export const APPS: AppDef[] = [
  {
    id: "home",
    name: { id: "Beranda", en: "Home" },
    accent: "linear-gradient(155deg, #5ac8fa, #0a84ff)",
    defaultSize: { width: 760, height: 560 },
    inDock: true,
    onDesktop: false,
    keywords: ["home", "finder", "beranda", "desktop"],
  },
  {
    id: "about",
    name: { id: "Tentang Aku", en: "About Me" },
    accent: "linear-gradient(155deg, #ffd60a, #ff9f0a)",
    defaultSize: { width: 720, height: 560 },
    inDock: true,
    onDesktop: true,
    keywords: ["about", "tentang", "profil", "fathir", "ftrman"],
  },
  {
    id: "projects",
    name: { id: "Projek", en: "Projects" },
    accent: "linear-gradient(155deg, #bf5af2, #5e5ce6)",
    defaultSize: { width: 820, height: 620 },
    inDock: true,
    onDesktop: true,
    keywords: ["projects", "projek", "portfolio", "space", "bakery", "orins", "kucing", "tic tac toe"],
  },
  {
    id: "skills",
    name: { id: "Skill", en: "Skills" },
    accent: "linear-gradient(155deg, #30d158, #0a9e4f)",
    defaultSize: { width: 760, height: 580 },
    inDock: true,
    onDesktop: true,
    keywords: ["skills", "skill", "figma", "canva", "html", "css", "javascript", "react", "next"],
  },
  {
    id: "experience",
    name: { id: "Pengalaman", en: "Experience" },
    accent: "linear-gradient(155deg, #ff6482, #ff375f)",
    defaultSize: { width: 760, height: 600 },
    inDock: true,
    onDesktop: true,
    keywords: ["experience", "pengalaman", "sekolah", "education", "kodein", "al-araf", "amwa"],
  },
  {
    id: "contact",
    name: { id: "Kontak", en: "Contact" },
    accent: "linear-gradient(155deg, #64d2ff, #0a84ff)",
    defaultSize: { width: 640, height: 560 },
    inDock: true,
    onDesktop: true,
    keywords: ["contact", "kontak", "email", "whatsapp", "instagram", "github", "social"],
  },
  {
    id: "games",
    name: { id: "FTRMAN Launcher", en: "FTRMAN Launcher" },
    accent: "linear-gradient(155deg, #ff9f0a, #ff453a)",
    defaultSize: { width: 800, height: 600 },
    inDock: true,
    onDesktop: true,
    keywords: ["games", "game", "main", "play", "malam meteor", "ftrman games", "ftrman launcher", "launcher"],
  },
  {
    id: "resume",
    name: { id: "Resume", en: "Resume" },
    accent: "linear-gradient(155deg, #98989d, #48484a)",
    defaultSize: { width: 740, height: 620 },
    inDock: true,
    onDesktop: true,
    keywords: ["resume", "cv", "curriculum vitae", "download"],
  },
  {
    // Jendela game FTRMAN: ikon dock muncul sebagai tab baru saat game dibuka.
    id: "game",
    name: { id: "FTRMAN", en: "FTRMAN" },
    accent: "#ffffff",
    defaultSize: { width: 900, height: 560 },
    inDock: false,
    onDesktop: false,
    keywords: ["game", "ftrman", "ftrman launcher"],
  },
];

export const APP_BY_ID: Record<AppId, AppDef> = APPS.reduce(
  (acc, app) => {
    acc[app.id] = app;
    return acc;
  },
  {} as Record<AppId, AppDef>
);
