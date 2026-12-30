// Konten portofolio FTRMAN — diambil dari konten yang sudah ada di situs
// (halaman utama, Projects.tsx, Skills.tsx, Contact.tsx, data sekolah di
// LorongScene, dan profil di GameOverlay). Tidak ada data baru yang dikarang.

export type Bilingual = { id: string; en: string };

export const PROFILE = {
  name: "Fathir Akbar",
  nickname: "FTRMAN",
  role: {
    id: "Pelajar · Web Dev · Desain",
    en: "Student · Web Dev · Design",
  } satisfies Bilingual,
  bio: {
    id: "Hallo! Aku Fathir Akbar, seorang pelajar yang suka belajar dunia IT, terutama website, pemrograman, dan desain. Aku juga senang membantu orang lain dengan skill yang aku punya.",
    en: "Hello! I'm Fathir Akbar, a student who loves learning about IT, especially websites, programming, and design. I also enjoy helping others with the skills I have.",
  } satisfies Bilingual,
  shortIntro: {
    id: "Pelajar yang suka website, pemrograman, dan desain.",
    en: "A student who loves websites, programming, and design.",
  } satisfies Bilingual,
  quote: {
    id: "\"bukan gambar dari kimi no nawa\"",
    en: "\"not an image from kimi no nawa\"",
  } satisfies Bilingual,
  image: "/images/ftrmanstyle.png",
  logo: "/images/FTRMAN-LOGO.png",
  email: "fathir.akbar123321@gmail.com",
  whatsapp: "https://wa.me/6285719534353",
} as const;

export type SocialLink = {
  label: string;
  href: string;
  image?: string;
  icon: "instagram" | "github" | "email" | "whatsapp";
};

export const SOCIALS: SocialLink[] = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/ftr_ak4/",
    image: "/images/instagram.jpeg",
    icon: "instagram",
  },
  {
    label: "GitHub",
    href: "https://github.com/Fathir-akbar",
    image: "/images/Github.jpeg",
    icon: "github",
  },
  {
    label: "Email",
    href: "mailto:fathir.akbar123321@gmail.com",
    image: "/images/email.jpeg",
    icon: "email",
  },
  {
    label: "WhatsApp",
    href: "https://wa.me/6285719534353",
    icon: "whatsapp",
  },
];

export const GITHUB_PROFILE = "https://github.com/Fathir-akbar";

export type Project = {
  name: string;
  image: string;
  link: string;
  descriptionId: string;
  descriptionEn: string;
  tech: string[];
  github?: string;
};

export const PROJECTS: Project[] = [
  {
    name: "Space",
    image: "/images/space.png",
    link: "https://fathir-tugas-frontend-8.netlify.app/",
    descriptionId:
      "Landing page bertema luar angkasa dengan desain modern, animasi halus, dan tampilan responsif di semua perangkat.",
    descriptionEn:
      "A space-themed landing page with a modern design, smooth animations, and a responsive layout on all devices.",
    tech: ["HTML", "CSS", "JavaScript"],
  },
  {
    name: "Tic Tac Toe",
    image: "/images/tiktak.png",
    link: "https://tic-tac-toe-fathir-tugas.netlify.app/",
    descriptionId:
      "Game klasik Tic Tac Toe untuk dua pemain dengan tampilan bersih, interaktif, dan mudah dimainkan.",
    descriptionEn:
      "The classic Tic Tac Toe game for two players with a clean, interactive, and easy-to-play design.",
    tech: ["HTML", "CSS", "JavaScript"],
  },
  {
    name: "Bakery",
    image: "/images/bakery.png",
    link: "https://tugas-frontend-11-12.netlify.app/",
    descriptionId:
      "Website toko roti dengan nuansa hangat, galeri produk menarik, dan tata letak yang menggugah selera.",
    descriptionEn:
      "A bakery website with a warm feel, an attractive product gallery, and an appetizing layout.",
    tech: ["HTML", "CSS", "JavaScript"],
  },
  {
    name: "Kucing",
    image: "/images/kucing.png",
    link: "https://fathir-akbar-tugas-11-b.netlify.app/",
    descriptionId:
      "Website tentang kucing berisi informasi menarik dan galeri foto, dibangun dengan layout yang rapi dan responsive.",
    descriptionEn:
      "A cat website with interesting information and a photo gallery, built with a neat and responsive layout.",
    tech: ["HTML", "CSS", "JavaScript"],
  },
  {
    name: "Orins",
    image: "/images/orins.png",
    link: "https://orins-company-profile.vercel.app/",
    descriptionId:
      "Company profile Orins dengan desain profesional, elegan, dan responsif di semua perangkat.",
    descriptionEn:
      "The Orins company profile with a professional, elegant design that is responsive on all devices.",
    tech: ["HTML", "CSS", "JavaScript"],
  },
];

export type Skill = {
  name: string;
  level: number;
  category: "design" | "frontend";
  icon?: "figma" | "canva" | "html" | "css" | "javascript" | "tailwind" | "nextjs" | "react";
};

export const SKILLS: Skill[] = [
  { name: "Figma", level: 95, category: "design", icon: "figma" },
  { name: "Canva", level: 90, category: "design", icon: "canva" },
  { name: "HTML", level: 85, category: "frontend", icon: "html" },
  { name: "CSS", level: 80, category: "frontend", icon: "css" },
  { name: "JavaScript", level: 30, category: "frontend", icon: "javascript" },
  { name: "Tailwind CSS", level: 20, category: "frontend", icon: "tailwind" },
  { name: "Next.js", level: 20, category: "frontend", icon: "nextjs" },
  { name: "React", level: 20, category: "frontend", icon: "react" },
];

export type EducationItem = {
  title: string;
  note: Bilingual;
  url?: string;
  image: string;
};

export const EDUCATION: EducationItem[] = [
  {
    title: "SMA Kodein",
    note: { id: "Sekolah menengah atas", en: "Senior high school" },
    url: "https://kodein.sch.id/",
    image: "/images/mading-kodein.jpg",
  },
  {
    title: "SMP Al-Araf",
    note: { id: "Sekolah menengah pertama", en: "Junior high school" },
    url: "https://web.alaraf-indonesia.sch.id/",
    image: "/images/mading-araf.jpg",
  },
  {
    title: "SD AMWA",
    note: { id: "Sekolah dasar", en: "Elementary school" },
    image: "/images/mading-amwa.jpg",
  },
];

export type GameInfo = {
  id: string;
  title: string;
  tagline: Bilingual;
  description: Bilingual;
  image: string;
  tags: string[];
};

export const GAMES: GameInfo[] = [
  {
    id: "malam-meteor",
    title: "FTRMAN: Malam Meteor",
    tagline: {
      id: "Cerita pixel interaktif",
      en: "Interactive pixel story",
    },
    description: {
      id: "Game cerita pixel-art interaktif. Mulai di kamar FTRMAN, keluar ke kota dan sekolah, naik bis bertemu Fathir, lalu ikuti cerita malam meteor. Ada mode Player dengan simpanan game, kontrol keyboard dan sentuh.",
      en: "An interactive pixel-art story game. Start in FTRMAN's room, go out to the city and school, take the bus to meet Fathir, and follow the meteor night story. Includes a Player mode with game saves, keyboard controls, and touch controls.",
    },
    image: "/images/ftrmanvol1.png",
    tags: ["Story", "Pixel Art", "Save Game"],
  },
];

export type Wallpaper = {
  id: string;
  name: Bilingual;
  image?: string;
};

export const WALLPAPERS: Wallpaper[] = [
  {
    id: "tahoe",
    name: { id: "Tahoe Liquid", en: "Tahoe Liquid" },
  },
  {
    id: "meteor",
    name: { id: "Malam Meteor", en: "Meteor Night" },
    image: "/images/meteor-malam.png",
  },
  {
    id: "pegunungan-sore",
    name: { id: "Pegunungan Sore", en: "Mountain Dusk" },
    image: "/images/pegunungan-sore.png",
  },
  {
    id: "pemandanganmalam",
    name: { id: "Malam Gunung", en: "Night View" },
    image: "/images/pemandanganmalam.png",
  },
  {
    id: "space",
    name: { id: "Space", en: "Space" },
    image: "/images/space.png",
  },
  {
    id: "samsung",
    name: { id: "Samsung", en: "Samsung" },
    image: "/images/samsung.jpg",
  },
];

export function pickLang(lang: "id" | "en", value: Bilingual): string {
  return lang === "en" ? value.en : value.id;
}
