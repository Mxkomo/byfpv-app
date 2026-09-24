import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const isDevelopment = process.env.NODE_ENV === "development";

// Supabase (Auth + client-side cloud build sync + public Storage URLs for
// photos): the project's own origin, local or cloud depending on the env.
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
  : null;

// Hosts actually used by catalog images (components.image_url,
// component_bundles.image_url, as of 2026-09-24): AliExpress CDN for
// almost all of them, and a few manufacturer/retailer sites. A component
// imported with an image from a new host will show no image until that
// host is added here.
const CATALOG_IMAGE_HOSTS = [
  "https://*.aliexpress-media.com",
  "https://*.alicdn.com",
  "https://cdn.shopify.com",
  "https://rushfpv.net",
  "https://pyrodrone.com",
  "https://www.racedayquads.com",
  "https://wrekd.com",
  "https://www.rotorama.com",
];

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next injects inline scripts (RSC payload, hydration) without a nonce
  // when headers are static. In development only: eval (HMR) and the
  // Vercel Analytics debug script, which in production is served from the
  // site's own origin (/_vercel/insights).
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`,
  // Inline style attributes are used throughout (card background images,
  // computed widths).
  "style-src 'self' 'unsafe-inline'",
  // blob: = local previews of photos before upload.
  ["img-src 'self' data: blob:", supabaseOrigin, ...CATALOG_IMAGE_HOSTS]
    .filter(Boolean)
    .join(" "),
  "font-src 'self' data:",
  ["connect-src 'self'", supabaseOrigin, isDevelopment ? "ws:" : null]
    .filter(Boolean)
    .join(" "),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // Only when Supabase itself is HTTPS (cloud): a local production build
  // (`next build && next start` against http://127.0.0.1) would otherwise
  // have its Storage images rewritten to an unreachable https:// URL.
  ...(supabaseOrigin?.startsWith("https://") ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Redundant with frame-ancestors 'none' for browsers without CSP 2.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
