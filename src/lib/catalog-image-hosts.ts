// Hosts allowed for catalog images (components.image_url): the CSP img-src
// of next.config.ts and the publication guard read this one list. A
// component published with an image from another host would show no image.
export const CATALOG_IMAGE_HOSTS = [
  "https://*.aliexpress-media.com",
  "https://*.alicdn.com",
  "https://cdn.shopify.com",
  "https://rushfpv.net",
  "https://pyrodrone.com",
  "https://www.racedayquads.com",
  "https://wrekd.com",
  "https://www.rotorama.com",
] as const;

// The URL is https and its host is allowed by the CSP (a "*." entry allows
// any subdomain, not the bare domain).
export function isAllowedCatalogImageUrl(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  return CATALOG_IMAGE_HOSTS.some((entry) => {
    const host = entry.replace("https://", "");
    return host.startsWith("*.") ? parsed.hostname.endsWith(host.slice(1)) : parsed.hostname === host;
  });
}
