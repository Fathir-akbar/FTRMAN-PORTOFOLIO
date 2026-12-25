import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/upload-galery", destination: "/upload-galeri", permanent: true },
      { source: "/upload-galery/:path*", destination: "/upload-galeri", permanent: true },
    ];
  },
};

export default nextConfig;
