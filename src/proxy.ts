import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: [
    "/upload-galeri",
    "/donotenterkhususftrman",
    "/api/gallery/:path*",
    "/api/auth/pin",
    "/api/auth/logout",
    "/api/auth/me",
  ],
};

/**
 * Kunci halaman upload dan semua API ubah/hapus di pintu masuk.
 * Login dicek lagi di dalam tiap API (defense in depth).
 * Proxy tidak bisa import modul Node crypto, jadi tokennya
 * dicek keberadaannya saja di sini — validasi penuh ada di API.
 * Token sah = cookie admin `ftrman_admin` ATAU cookie PIN `ftrman_pin`.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname === "/api/auth/logout" ||
    pathname === "/api/auth/pin" ||
    pathname === "/api/auth/me" ||
    pathname === "/donotenterkhususftrman"
  ) {
    return NextResponse.next();
  }

  const adminToken = request.cookies.get("ftrman_admin")?.value;
  const pinToken = request.cookies.get("ftrman_pin")?.value;
  const hasToken = Boolean(
    (adminToken && adminToken.length >= 32) || (pinToken && pinToken.length >= 32),
  );

  if (pathname === "/upload-galeri") {
    if (!hasToken) {
      return NextResponse.redirect(new URL("/donotenterkhususftrman", request.url));
    }
    return NextResponse.next();
  }

  // GET /api/gallery = publik. Selain itu wajib login admin atau PIN.
  if (request.method === "GET") return NextResponse.next();
  if (!hasToken) {
    return NextResponse.json({ error: "Harus login dulu." }, { status: 401 });
  }
  return NextResponse.next();
}
