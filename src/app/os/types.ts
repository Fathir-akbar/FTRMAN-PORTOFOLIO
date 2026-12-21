import type { AppId } from "./apps";
import type { GenieOrigin } from "./genie";

export type WindowState = {
  id: string;
  appId: AppId;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  minimized: boolean;
  minimizing?: boolean;
  maximized: boolean;
  closing: boolean;
  // Posisi ikon yang diklik saat jendela dibuka: animasi genie mulai/berakhir di sana.
  origin?: GenieOrigin | null;
};

export type OSTheme = "light" | "dark";

export type OSSettings = {
  theme: OSTheme;
  wallpaper: string;
  volume: number;
  brightness: number;
  showWidgets: boolean;
};
