import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://ogdccbbwfktrvhnkorvt.supabase.co",
  "connect-src 'self' https://ogdccbbwfktrvhnkorvt.supabase.co wss://ogdccbbwfktrvhnkorvt.supabase.co https://api.github.com https://open.er-api.com https://cloudflareinsights.com",
  "worker-src 'self'",
  "child-src 'self'",
  "media-src 'self'",
  "frame-src 'none'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Origin-Agent-Cluster", value: "?1" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Permissions-Policy",
    value:
      "accelerometer=(), autoplay=(), bluetooth=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), hid=(), magnetometer=(), microphone=(self), midi=(), payment=(), picture-in-picture=(), publickey-credentials-get=(self), screen-wake-lock=(), serial=(), usb=(), xr-spatial-tracking=()",
  },
];

const NO_STORE_HEADER = [
  { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
  { key: "Pragma", value: "no-cache" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  transpilePackages: [
    "@nusarta/config",
    "@nusarta/ui",
    "@nusarta/utils",
    "@nusarta/types",
  ],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: SECURITY_HEADERS,
      },
      {
        source: "/app",
        headers: NO_STORE_HEADER,
      },
      {
        source: "/login",
        headers: NO_STORE_HEADER,
      },
      {
        source: "/register",
        headers: NO_STORE_HEADER,
      },
      {
        source: "/forgot-password",
        headers: NO_STORE_HEADER,
      },
      {
        source: "/reset-password",
        headers: NO_STORE_HEADER,
      },
      {
        source: "/auth/callback",
        headers: NO_STORE_HEADER,
      },
      {
        source: "/api/(.*)",
        headers: NO_STORE_HEADER,
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/downloads/NUSARTA.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="NUSARTA.apk"' },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [],
    unoptimized: true,
  },
};

export default (phase) => ({
  ...nextConfig,
  // Keep development assets intact while a production build runs.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
});
