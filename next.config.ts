import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const gtm = process.env.NEXT_PUBLIC_GTM_ID ? " https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://www.google.com https://googleads.g.doubleclick.net https://*.licdn.com https://px.ads.linkedin.com" : "";

// Public pages are statically cached (ISR), so a per-request nonce is not possible.
// See docs/ARCHITECTURE.md, ADR-08.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${gtm}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${gtm}`,
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}${gtm}`,
  `frame-src${gtm || " 'none'"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Netlify's CDN compresses every answer. Compressing here too would make it keep one copy of each page per browser type.
  compress: !process.env.NETLIFY,
  // Inlined at build time, so the proxy and the functions see them on any host.
  env: { REDIRECT_HOSTS: process.env.REDIRECT_HOSTS ?? "", DEPLOY_CONTEXT: process.env.CONTEXT ?? process.env.VERCEL_ENV ?? "", ON_NETLIFY: process.env.NETLIFY ? "1" : "" },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  serverExternalPackages: ["@react-pdf/renderer", "pg"],
  outputFileTracingIncludes: { "/**": ["./src/assets/fonts/*.woff", "./public/brand/*.png"] },
  async headers() {
    const priv = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "private, no-store" }];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      { source: "/admin/:path*", headers: priv },
      { source: "/api/:path*", headers: priv },
      { source: "/((?:lab/resultado|en/lab/result|minha-conta|en/workspace|checkout|en/checkout|agendamento|en/booking|entrar|en/login).*)", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/brand/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
    ];
  },
};

export default nextConfig;
