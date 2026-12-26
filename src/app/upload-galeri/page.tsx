"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUploadedProject,
  deleteSharedProject,
  loadUploadedProjects,
  updateSharedProject,
  type GalleryProject,
} from "../gallery-store";
import { tt, useLang } from "../lang";
import { loadRating } from "../rating-store";

const MAX_PHOTO_BYTES = 1_500_000;

export default function UploadGaleriPage() {
  const router = useRouter();
  const lang = useLang();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tools, setTools] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [uploads, setUploads] = useState<GalleryProject[]>([]);
  const [ratingAvg, setRatingAvg] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [tab, setTab] = useState<"upload" | "rating">("upload");

  const refresh = useCallback(async () => {
    setUploads(await loadUploadedProjects());
  }, []);

  useEffect(() => {
    void refresh();
    void loadRating().then((r) => {
      setRatingAvg(r.average);
      setRatingCount(r.count);
    });
  }, [refresh]);

  const onPhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setSaved(false);
    setError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(tt(lang, "File foto harus berupa gambar.", "The photo file must be an image."));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError(tt(lang, "Foto terlalu besar. Pakai foto di bawah 1,5 MB.", "Photo is too large. Use a photo under 1.5 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoUrl(String(reader.result ?? ""));
      setPhotoName(file.name);
    };
    reader.onerror = () => setError(tt(lang, "Foto gagal dibaca. Coba lagi.", "Failed to read the photo. Try again."));
    reader.readAsDataURL(file);
  };

  const onLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/");
    router.refresh();
  };

  const onDelete = async (id?: number) => {
    if (!id) return;
    setError("");
    setBusy(true);
    const result = await deleteSharedProject(id).catch(() => null);
    setBusy(false);
    if (!result?.ok) {
      setError(result?.error ?? tt(lang, "Gagal menghapus. Coba lagi.", "Failed to delete. Try again."));
      if (result && !result.ok && /login/i.test(result.error)) {
        router.push("/login?next=/upload-galeri");
      }
      return;
    }
    setUploads(result.projects);
    if (editingId === id) onCancelEdit();
  };

  const onEdit = (item: GalleryProject) => {
    if (!item.id) return;
    setEditingId(item.id);
    setName(item.name);
    setDescription(item.tag);
    setTools((item.tools ?? []).join(", "));
    setLinkUrl(item.link ?? "");
    setPhotoUrl(item.image);
    setPhotoName("");
    setError("");
    setSaved(false);
    document.getElementById("photo")?.scrollIntoView({ behavior: "smooth" });
  };

  const onCancelEdit = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setTools("");
    setLinkUrl("");
    setPhotoUrl("");
    setPhotoName("");
    setError("");
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSaved(false);
    if (!photoUrl) {
      setError(tt(lang, "Isi foto dulu.", "Add a photo first."));
      return;
    }
    if (!name.trim()) {
      setError(tt(lang, "Isi nama projek dulu.", "Enter the project name first."));
      return;
    }
    if (!description.trim()) {
      setError(tt(lang, "Isi deskripsi singkat dulu.", "Enter a short description first."));
      return;
    }
    const toolList = tools
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (toolList.length === 0) {
      setError(tt(lang, "Isi tools yang dipakai dulu.", "Enter the tools used first."));
      return;
    }
    const rawLink = linkUrl.trim();
    if (!rawLink) {
      setError(tt(lang, "Isi URL projek dulu, supaya webnya bisa dibuka dari galeri.", "Enter the project URL first, so the website can be opened from the gallery."));
      return;
    }
    try {
      const parsed = new URL(/^https?:\/\//i.test(rawLink) ? rawLink : `https://${rawLink}`);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("bad protocol");
    } catch {
      setError(tt(lang, "URL tidak benar. Contoh: https://contoh.com", "Invalid URL. Example: https://example.com"));
      return;
    }
    setBusy(true);
    const normalizedLink =
      /^https?:\/\//i.test(rawLink) ? rawLink : `https://${rawLink}`;
    const project: GalleryProject = {
      name: name.trim(),
      tag: description.trim(),
      image: photoUrl,
      link: normalizedLink,
      tools: toolList,
    };
    const result =
      editingId !== null
        ? await updateSharedProject(editingId, project).catch(() => null)
        : await createUploadedProject(project).catch(() => null);
    setBusy(false);
    if (!result?.ok) {
      setError(result?.error ?? tt(lang, "Gagal menyimpan. Coba lagi.", "Failed to save. Try again."));
      if (result && !result.ok && /login/i.test(result.error)) {
        router.push("/login?next=/upload-galeri");
      }
      return;
    }
    setUploads(result.projects);
    setName("");
    setDescription("");
    setTools("");
    setLinkUrl("");
    setPhotoUrl("");
    setPhotoName("");
    setEditingId(null);
    setSaved(true);
  };

  return (
    <main className="min-h-screen bg-[#101014] px-4 py-10 text-[#f4f5ef]">
      <div className="mx-auto flex w-full max-w-4xl gap-6">
        <aside className="hidden w-44 shrink-0 sm:block">
          <nav className="sticky top-10 flex flex-col gap-2 rounded-2xl bg-[#1d1d24] p-3">
            <button
              type="button"
              onClick={() => setTab("upload")}
              className={`rounded-lg px-3 py-2 text-left text-sm font-bold transition-colors ${
                tab === "upload"
                  ? "bg-[#ffa52d] text-[#141318]"
                  : "text-[#b9bcb5] hover:bg-[#2a2a33]"
              }`}
            >
              {tt(lang, "Upload", "Upload")}
            </button>
            <button
              type="button"
              onClick={() => setTab("rating")}
              className={`rounded-lg px-3 py-2 text-left text-sm font-bold transition-colors ${
                tab === "rating"
                  ? "bg-[#ffa52d] text-[#141318]"
                  : "text-[#b9bcb5] hover:bg-[#2a2a33]"
              }`}
            >
              {tt(lang, "Rating", "Rating")}
            </button>
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <div className="mb-4 flex gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => setTab("upload")}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors ${
                tab === "upload"
                  ? "bg-[#ffa52d] text-[#141318]"
                  : "bg-[#1d1d24] text-[#b9bcb5]"
              }`}
            >
              {tt(lang, "Upload", "Upload")}
            </button>
            <button
              type="button"
              onClick={() => setTab("rating")}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors ${
                tab === "rating"
                  ? "bg-[#ffa52d] text-[#141318]"
                  : "bg-[#1d1d24] text-[#b9bcb5]"
              }`}
            >
              {tt(lang, "Rating", "Rating")}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="text-sm text-[#ffa52d] underline">
            {tt(lang, "← Kembali ke beranda", "← Back to home")}
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg border border-[#3a3d44] bg-[#1d1d24] px-3 py-1.5 text-xs font-bold"
          >
            {tt(lang, "Keluar (logout)", "Sign out")}
          </button>
        </div>
        {tab === "upload" ? (
          <>
            <h1 className="mt-4 text-3xl font-bold">{tt(lang, "Upload Projek Galeri Web", "Upload a Galeri Web Project")}</h1>
        <p className="mt-2 text-sm text-[#b9bcb5]">
          {tt(lang, "Isi foto, nama projek, deskripsi singkat, dan URL projek. Projek yang disimpan tersimpan di database bersama, jadi langsung bisa dilihat semua orang di Galeri Web di dalam game. URL dipakai tombol Buka web di galeri supaya web projek bisa dibuka.", "Fill in the photo, project name, short description, and project URL. Saved projects are stored in the shared database, so everyone can see them right away in Galeri Web inside the game. The URL is used by the Open web button in the gallery so the project website can be opened.")}
        </p>

        <form
          onSubmit={onSubmit}
          className="mt-6 space-y-5 rounded-2xl bg-[#1d1d24] p-5"
        >
          <div>
            <label htmlFor="photo" className="mb-2 block text-sm font-bold">
              {tt(lang, "Foto", "Photo")}
            </label>
            <input
              id="photo"
              type="file"
              accept="image/*"
              onChange={onPhotoChange}
              className="block w-full text-sm"
            />
            {photoName ? (
              <p className="mt-1 text-xs text-[#9aa0aa]">{photoName}</p>
            ) : null}
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoUrl}
                alt={tt(lang, "Pratinjau foto projek", "Project photo preview")}
                className="mt-3 max-h-52 w-full rounded-lg object-contain"
              />
            ) : null}
          </div>

          <div>
            <label htmlFor="project-name" className="mb-2 block text-sm font-bold">
              {tt(lang, "Nama projek", "Project name")}
            </label>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={tt(lang, "Contoh: Website toko kopi", "Example: Coffee shop website")}
              className="w-full rounded-lg border border-[#3a3d44] bg-[#141318] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="mb-2 block text-sm font-bold"
            >
              {tt(lang, "Deskripsi singkat", "Short description")}
            </label>
            <textarea
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={tt(lang, "Satu-dua kalimat tentang projek ini", "One or two sentences about this project")}
              rows={3}
              className="w-full rounded-lg border border-[#3a3d44] bg-[#141318] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="project-tools" className="mb-2 block text-sm font-bold">
              {tt(lang, "Tools yang dipakai", "Tools used")}
            </label>
            <input
              id="project-tools"
              type="text"
              value={tools}
              onChange={(event) => setTools(event.target.value)}
              placeholder={tt(lang, "Contoh: HTML, CSS, JavaScript, Figma", "Example: HTML, CSS, JavaScript, Figma")}
              className="w-full rounded-lg border border-[#3a3d44] bg-[#141318] px-3 py-2 text-sm"
            />
            <p className="mt-1 text-xs text-[#9aa0aa]">
              {tt(lang, "Pisahkan dengan koma. Isi sendiri sesuai yang kamu pakai.", "Separate with commas. Fill it in yourself with what you used.")}
            </p>
          </div>

          <div>
            <label htmlFor="project-link" className="mb-2 block text-sm font-bold">
              {tt(lang, "URL projek (webnya)", "Project URL (the website)")}
            </label>
            <input
              id="project-link"
              type="text"
              inputMode="url"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder={tt(lang, "Contoh: https://website-kamu.com", "Example: https://your-website.com")}
              className="w-full rounded-lg border border-[#3a3d44] bg-[#141318] px-3 py-2 text-sm"
            />
            <p className="mt-1 text-xs text-[#9aa0aa]">
              {tt(lang, "Wajib diisi. URL ini yang dibuka tombol Buka web di Galeri Web game.", "Required. This URL is opened by the Open web button in the game's Galeri Web.")}
            </p>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-[#ffb4ab]">
              {error}
            </p>
          ) : null}
          {saved ? (
            <p role="status" className="text-sm text-[#7bd88f]">
              {tt(lang, "Tersimpan. Buka game, masuk ke komputer, lalu buka Galeri Web. Semua orang bisa lihat sekarang.", "Saved. Open the game, go to the computer, then open Galeri Web. Everyone can see it now.")}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#ffa52d] px-4 py-3 text-sm font-bold text-[#141318] disabled:opacity-60"
          >
            {busy
              ? tt(lang, "Menyimpan...", "Saving...")
              : editingId !== null
                ? tt(lang, "Simpan Perubahan", "Save Changes")
                : tt(lang, "Simpan ke Galeri Web", "Save to Galeri Web")}
          </button>
          {editingId !== null ? (
            <button
              type="button"
              onClick={onCancelEdit}
              className="w-full rounded-lg border border-[#3a3d44] bg-[#141318] px-4 py-3 text-sm font-bold text-[#f4f5ef]"
            >
              {tt(lang, "Batal Edit", "Cancel Edit")}
            </button>
          ) : null}
        </form>

        {uploads.length > 0 ? (
          <section className="mt-8">
            <h2 className="text-lg font-bold">{tt(lang, "Projek yang sudah diupload", "Uploaded projects")}</h2>
            <ul className="mt-3 space-y-3">
              {uploads.map((item) => (
                <li
                  key={item.id ?? `${item.name}-${item.image}`}
                  className="flex items-center gap-3 rounded-xl bg-[#1d1d24] p-3"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-14 w-24 shrink-0 rounded object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{item.name}</span>
                    <span className="block text-xs text-[#9aa0aa]">
                      {item.tag}
                    </span>
                    {item.tools && item.tools.length > 0 ? (
                      <span className="block text-xs text-[#7bd88f]">
                        {item.tools.join(", ")}
                      </span>
                    ) : null}
                    {item.link ? (
                      <span className="block truncate text-xs text-[#ffa52d]">
                        {item.link}
                      </span>
                    ) : (
                      <span className="block text-xs text-[#ffb4ab]">
                        {tt(lang, "Belum ada URL — tekan Edit lalu isi URL.", "No URL yet — press Edit and add the URL.")}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={busy || !item.id}
                    onClick={() => onEdit(item)}
                    aria-label={`${tt(lang, "Edit projek", "Edit project")} ${item.name}`}
                    className="shrink-0 rounded-lg bg-[#ffa52d] px-3 py-2 text-xs font-bold text-[#141318] disabled:opacity-60"
                  >
                    {tt(lang, "Edit", "Edit")}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !item.id}
                    onClick={() => onDelete(item.id)}
                    aria-label={`${tt(lang, "Hapus projek", "Delete project")} ${item.name}`}
                    className="shrink-0 rounded-lg border border-[#5a2b2b] bg-[#2d1b1b] px-3 py-2 text-xs font-bold text-[#ffb4ab] disabled:opacity-60"
                  >
                    {tt(lang, "Hapus", "Delete")}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
          </>
        ) : null}
        {tab === "rating" ? (
          <section className="mt-4 rounded-2xl bg-[#1d1d24] p-5">
            <h1 className="text-3xl font-bold">{tt(lang, "Rating Web", "Website Rating")}</h1>
            <p className="mt-2 text-sm text-[#b9bcb5]">
              {tt(lang, "Hasil rating dari pengunjung website.", "Rating results from website visitors.")}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-2xl text-[#ffa52d]">★</span>
              <span className="text-lg font-bold">
                {ratingCount > 0 ? ratingAvg.toFixed(1) : "-"}
              </span>
              <span className="text-sm text-[#9aa0aa]">/ 5</span>
              <span className="ml-2 text-sm text-[#9aa0aa]">
                ({ratingCount} {tt(lang, "rating", "ratings")})
              </span>
            </div>
          </section>
        ) : null}
        </div>
      </div>
    </main>
  );
}
