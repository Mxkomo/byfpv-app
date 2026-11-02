import { isBuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";
import type { CatalogFilterSort } from "./catalog-filter-engine";

// L'ancien catalogue du Builder (/builder/catalog?q=&category=&sort=&status=)
// est remplacé par /components/<catégorie>. Ses tris deviennent ceux du
// nouveau moteur ; le poids n'y est pas un tri, et l'état de compatibilité
// (status) relève des pages de sélection du Builder : tous deux sont
// abandonnés.
const LEGACY_SORTS: Readonly<Record<string, CatalogFilterSort>> = {
  "name-asc": "name",
  "name-desc": "name",
  "price-asc": "price-asc",
  "price-desc": "price-desc",
};

export type CatalogRedirectTarget = {
  pathname: "/components" | `/components/${string}`;
  query: Record<string, string>;
};

/** Cible de la redirection 308 d'un ancien lien du catalogue du Builder.
 * Sans catégorie valide : l'accueil du catalogue (qui n'a ni recherche ni
 * tri). */
export function resolveLegacyCatalogRedirect(searchParams: URLSearchParams): CatalogRedirectTarget {
  const category = searchParams.get("category") ?? "";
  if (!isBuilderComponentRouteSlug(category)) {
    return { pathname: "/components", query: {} };
  }

  const query: Record<string, string> = {};
  const search = (searchParams.get("q") ?? "").trim().slice(0, 100);
  if (search !== "") query.q = search;
  const sort = LEGACY_SORTS[searchParams.get("sort") ?? ""];
  if (sort) query.sort = sort;

  return { pathname: `/components/${category}`, query };
}

const LEGACY_CATALOG_PATH = /^\/(?:(fr|en)\/)?builder\/catalog\/?$/;

/** URL de destination (chemin + requête, préfixe de langue gardé, sauf le
 * français servi sans préfixe) si `pathname` est l'ancien catalogue du
 * Builder, sinon null. Utilisé par le proxy pour un vrai 308 avant tout
 * rendu. */
export function getLegacyBuilderCatalogRedirectPath(pathname: string, searchParams: URLSearchParams): string | null {
  const match = LEGACY_CATALOG_PATH.exec(pathname);
  if (!match) return null;
  const target = resolveLegacyCatalogRedirect(searchParams);
  const prefix = match[1] === "en" ? "/en" : "";
  const query = new URLSearchParams(target.query).toString();
  return `${prefix}${target.pathname}${query ? `?${query}` : ""}`;
}
