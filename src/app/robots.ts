import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/site-url";

// Pages privées, dépendantes d'un état local ou purement techniques : rien
// à indexer (et /out/offer/* sont des redirections affiliées).
const PRIVATE_LOCALIZED_PATHS = [
  "/auth",
  "/profile",
  "/suggest",
  "/community/new",
  "/builder/saved",
  "/builder/result",
  "/builder/compare",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/review",
        "/api/",
        "/out/",
        ...PRIVATE_LOCALIZED_PATHS,
        ...PRIVATE_LOCALIZED_PATHS.map((path) => `/en${path}`),
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
