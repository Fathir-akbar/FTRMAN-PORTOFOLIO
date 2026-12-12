"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLang, tt } from "../lang";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const lang = useLang();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || tt(lang, "Login gagal. Coba lagi.", "Login failed. Try again."));
        setLoading(false);
        return;
      }
      const next = searchParams.get("next");
      router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/upload-galeri");
      router.refresh();
    } catch {
      setError(tt(lang, "Login gagal. Periksa koneksi lalu coba lagi.", "Login failed. Check your connection and try again."));
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#101014] px-4 py-10 text-[#f4f5ef]">
      <div className="w-full max-w-sm">
        <Link href="/" className="text-sm text-[#ffa52d] underline">
          {tt(lang, "← Kembali ke beranda", "← Back to home")}
        </Link>
        <h1 className="mt-4 text-3xl font-bold">{tt(lang, "Login Admin", "Admin Login")}</h1>
        <p className="mt-2 text-sm text-[#b9bcb5]">
          {tt(lang, "Halaman upload galeri hanya untuk FTRMAN. Masuk dulu untuk upload, edit, atau hapus projek.", "The gallery upload page is for FTRMAN only. Sign in to upload, edit, or delete projects.")}
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-5 rounded-2xl bg-[#1d1d24] p-5">
          <div>
            <label htmlFor="login-username" className="mb-2 block text-sm font-bold">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="w-full rounded-lg border border-[#3a3d44] bg-[#141318] px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-2 block text-sm font-bold">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-[#3a3d44] bg-[#141318] px-3 py-2 text-sm"
              required
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm text-[#ffb4ab]">{error}</p>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#ffa52d] px-4 py-3 text-sm font-bold text-[#141318] disabled:opacity-60"
          >
            {loading ? tt(lang, "Masuk...", "Signing in...") : tt(lang, "Masuk", "Sign in")}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
