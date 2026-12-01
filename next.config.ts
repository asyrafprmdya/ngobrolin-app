import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Izinkan dev server diakses lewat tunnel Cloudflare tanpa diblokir
  // sebagai cross-origin request. Tambahkan hostname named tunnel Anda di sini.
  allowedDevOrigins: ["*.trycloudflare.com"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:4000/:path*",
      },
    ];
  },
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
