import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  typedRoutes: true,
  async headers() {
    return [
      {
        // Camadas do avatar: o app sempre pede /avatar/...svg?v=<hash do conteudo>, entao podem ficar em cache longo.
        source: "/avatar/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }]
      }
    ];
  }
};

export default nextConfig;
