import { getLocale } from "next-intl/server";
import { permanentRedirect } from "../../../../i18n/navigation";
import { resolveLegacyCatalogRedirect } from "@/features/catalog-filters/legacy-builder-catalog-redirect";

/** Ancien catalogue du Builder. Le 308 est normalement fait par le proxy
 * (src/proxy.ts), avant tout rendu ; cette page n'est qu'un filet si une
 * requête l'atteint quand même. */
export default async function LegacyBuilderCatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) params.set(key, first);
  }

  return permanentRedirect({ href: resolveLegacyCatalogRedirect(params), locale: await getLocale() });
}
