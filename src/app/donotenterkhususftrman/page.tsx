"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import UploadGaleriPage from "../upload-galeri/page";
import { tt, useLang } from "../lang";

type GateState = "checking" | "locked" | "entered";

export default function DonotEnterKhususFtrmanPage() {
  const lang = useLang();
  const [state, setState] = useState<GateState>("checking");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/pin", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { entered?: boolean };
        if (!cancelled) setState(data.entered ? "entered" : "locked");
      } catch {
        if (!cancelled) setState("locked");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (pin.trim().length !== 6) {
      setError(tt(lang, "Kode harus 6 digit.", "The code must be 6 digits."));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || tt(lang, "Kode salah. Coba lagi.", "Wrong code. Try again."));
        setBusy(false);
        return;
      }
      setPin("");
      setState("entered");
    } catch {
      setError(tt(lang, "Gagal memeriksa kode. Periksa koneksi lalu coba lagi.", "Failed to check the code. Check your connection and try again."));
      setBusy(false);
    }
  };

  const onExitPin = async () => {
    await fetch("/api/auth/pin", { method: "DELETE" }).catch(() => undefined);
    setState("locked");
    setPin("");
    setError("");
  };

  if (state === "checking") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101014] px-4 py-10 text-[#f4f5ef]">
        <p className="text-sm text-[#b9bcb5]">{tt(lang, "Memeriksa... ", "Checking... ")}</p>
      </main>
    );
  }

  if (state === "entered") {
    return (
      <div>
        <UploadGaleriPage />
        <div className="bg-[#101014] px-4 pb-10 text-center">
          <button
            type="button"
            onClick={onExitPin}
            className="rounded-lg border border-[#3a3d44] bg-[#1d1d24] px-3 py-1.5 text-xs font-bold text-[#f4f5ef]"
          >
            {tt(lang, "Keluar dari gerbang (kunci lagi)", "Exit gate (lock again)")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#101014] px-4 py-10 text-[#f4f5ef]">
      <div className="w-full max-w-sm">
        <Link href="/" className="text-sm text-[#ffa52d] underline">
          {tt(lang, "← Kembali ke beranda", "← Back to home")}
        </Link>
        <h1 className="mt-4 text-3xl font-bold">{tt(lang, "Khusus FTRMAN", "FTRMAN Only")}</h1>
        <p className="mt-2 text-sm text-[#b9bcb5]">
          {tt(lang, "Masukkan kode 6 digit untuk membuka daftar dan pembaruan galeri.", "Enter the 6-digit code to open the gallery list and updates.")}
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-5 rounded-2xl bg-[#1d1d24] p-5">
          <div>
            <label htmlFor="gate-pin" className="mb-2 block text-sm font-bold">
              {tt(lang, "Kode 6 digit", "6-digit code")}
            </label>
            <input
              id="gate-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
              className="w-full rounded-lg border border-[#3a3d44] bg-[#141318] px-3 py-2 text-sm tracking-[0.5em]"
              required
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm text-[#ffb4ab]">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#ffa52d] px-4 py-3 text-sm font-bold text-[#141318] disabled:opacity-60"
          >
            {busy ? tt(lang, "Memeriksa... ", "Checking... ") : tt(lang, "Masuk", "Enter")}
          </button>
        </form>
      </div>
    </main>
  );
}
