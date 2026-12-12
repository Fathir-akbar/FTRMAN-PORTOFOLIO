import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: ["/upload-galeri", "/api/gallery/:path*", "/api/auth/logout"],
};

/**
 * Kunci halaman upload dan semua API ubah/hapus di pintu masuk.
 * Login dicek lagi di dalam tiap API (defense in depth).
 * Proxy tidak bisa import modul Node crypto, jadi tokennya
 * dicek keberadaannya saja di sini — validasi penuh ada di API.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/api/auth/logout") {
    return NextResponse.next();
  }

  const token = request.cookies.get("ftrman_admin")?.value;
  const hasToken = Boolean(token && token.length >= 32);

  if (pathname === "/upload-galeri") {
    if (!hasToken) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", "/upload-galeri");
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // GET /api/gallery = publik. Selain itu wajib login.
  if (request.method === "GET") return NextResponse.next();
  if (!hasToken) {
    return NextResponse.json({ error: "Harus login dulu." }, { status: 401 });
  }
  return NextResponse.next();
}
