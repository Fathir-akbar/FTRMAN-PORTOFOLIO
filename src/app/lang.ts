"use client";

import { useSyncExternalStore } from "react";

export type Lang = "en" | "id";

const listeners = new Set<() => void>();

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
  const raw = (
    navigator.language ||
    navigator.languages?.[0] ||
    "id"
  ).toLowerCase();
  return raw.startsWith("en") ? "en" : raw.startsWith("id") || raw.startsWith("in") ? "id" : "en";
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
