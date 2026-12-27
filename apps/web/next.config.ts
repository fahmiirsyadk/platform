import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

const config: NextConfig = {
  agentRules: false,
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  images: { formats: ["image/avif", "image/webp"], qualities: [75, 90] },
  transpilePackages: ["@rent/api-contract", "@rent/art", "@rent/catalog", "@rent/domain", "@rent/ui"],
  typescript: { ignoreBuildErrors: true },
  redirects: async () =>
    [
      ["/wifi/ultra-5g", "/#ultra-5g"],
      ["/wifi/:slug", "/ke/:slug?produk=wifi"],
      ["/esim/:slug", "/ke/:slug?produk=esim"],
      ["/sim-card/:slug", "/ke/:slug?produk=sim"],
      ["/wifi", "/?produk=wifi"],
      ["/esim", "/?produk=esim"],
      ["/sim-card", "/?produk=sim"],
      ["/destinations", "/destinasi"],
      ["/umrah-hajj", "/ke/saudi-arabia"],
      ["/faq", "/#bantuan"],
      ["/profile/orders", "/masuk"],
      ["/auth/login", "/masuk"],
      ["/auth/register", "/masuk"],
      ["/daftar", "/masuk"],
    ].map(([source, destination]) => ({ source: source as string, destination: destination as string, permanent: false })),
  headers: async () => {
    const security = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
    ]
    const assets =
      process.env.NODE_ENV === "production"
        ? ["places", "art", "garis", "operator", "bayar", "wilayah"].map((folder) => ({
            source: `/${folder}/:path*`,
            headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
          }))
        : []
    return [{ source: "/:path*", headers: security }, ...assets]
  },
  rewrites: async () => ({
    beforeFiles: [
      { source: "/:locale(id|en)", has: [{ type: "query", key: "produk" }], destination: "/:locale/pilihan" },
      { source: "/:locale(id|en)", has: [{ type: "query", key: "tujuan" }], destination: "/:locale/pilihan" },
      { source: "/:locale(id|en)/ke/:slug", has: [{ type: "query", key: "produk" }], destination: "/:locale/ke/:slug/pilihan" },
    ],
    afterFiles: [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://127.0.0.1:4000"}/api/:path*` }],
    fallback: [],
  }),
}

export default createNextIntlPlugin("./src/i18n/request.ts")(config)
