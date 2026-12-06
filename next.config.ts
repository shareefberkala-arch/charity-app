import type { NextConfig } from "next";

function getSupabaseOrigins(): { httpOrigin: string; wsOrigin: string } {
  const raw = String(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  if (!raw || raw.includes("your-project-ref")) {
    return { httpOrigin: "", wsOrigin: "" };
  }
  try {
    const parsed = new URL(raw);
    const httpOrigin = parsed.origin;
    const wsOrigin = httpOrigin.replace(/^http/i, "ws");
    return { httpOrigin, wsOrigin };
  } catch {
    return { httpOrigin: "", wsOrigin: "" };
  }
}

const { httpOrigin, wsOrigin } = getSupabaseOrigins();
const isDev = process.env.NODE_ENV === "development";

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${httpOrigin ? ` ${httpOrigin}` : ""}`,
  `connect-src 'self'${httpOrigin ? ` ${httpOrigin}` : ""}${wsOrigin ? ` ${wsOrigin}` : ""}`,
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: cspDirectives,
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
