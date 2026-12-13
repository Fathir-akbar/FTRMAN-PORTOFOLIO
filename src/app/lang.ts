"use client";

import { useSyncExternalStore } from "react";

export type Lang = "en" | "id";

const listeners = new Set<() => void>();

const LANG_KEY = "ftrman-lang";
let storedLang: Lang | null | undefined;

function loadStoredLang(): Lang | null {
  if (storedLang !== undefined) return storedLang;
  try {
    const v = window.localStorage.getItem(LANG_KEY);
    storedLang = v === "en" || v === "id" ? v : null;
  } catch {
    storedLang = null;
  }
  return storedLang;
}

export function setLang(lang: Lang): void {
  storedLang = lang;
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // penyimpanan tidak tersedia: pilihan tetap berlaku sesi ini
  }
  listeners.forEach((listener) => listener());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onLanguageChange = () => listeners.forEach((listener) => listener());
  window.addEventListener("languagechange", onLanguageChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("languagechange", onLanguageChange);
  };
}

function getLang(): Lang {
  if (typeof navigator === "undefined") return "id";
  const stored = loadStoredLang();
  if (stored) return stored;
  const raw = (
    navigator.language ||
    navigator.languages?.[0] ||
    "id"
  ).toLowerCase();
  return raw.startsWith("en") ? "en" : raw.startsWith("id") || raw.startsWith("in") ? "id" : "en";
}

// Ikuti perubahan bahasa dari kode non-React (mis. scene Phaser yang perlu
// ganti gambar saat pemain mengubah bahasa di menu Setting).
export function subscribeLang(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function t(idText: string, enText: string): string {
  return getLang() === "en" ? enText : idText;
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "id" as Lang);
}

export function tt(lang: Lang, idText: string, enText: string): string {
  return lang === "en" ? enText : idText;
}
