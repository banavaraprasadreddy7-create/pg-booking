import type { NextConfig } from "next"

const config: NextConfig = {
  distDir: process.env.STUDENTPG_PREVIEW_BUILD === "1" ? ".studentpg/release" : ".next",
  poweredByHeader: false,
  experimental: { cpus: 2, serverActions: { bodySizeLimit: "5mb" } },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
      ],
    }]
  },
}

export default config
