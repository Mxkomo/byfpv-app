import type { Metadata } from "next";
import { getLocalizedPathname } from "./pathnames";
import { routing } from "./routing";

/**
 * Canonique + hreflang d'une page localisée : chaque version pointe vers
 * elle-même (la version EN ne doit jamais se déclarer doublon de la FR),
 * et déclare toutes les langues disponibles plus un x-default (la version
 * française, servie sans préfixe). Chemins relatifs à metadataBase
 * (src/app/layout.tsx).
 */
export function getLocalizedAlternates(
  locale: string,
  pathname: string,
): NonNullable<Metadata["alternates"]> {
  return {
    canonical: getLocalizedPathname(locale, pathname),
    languages: {
      ...Object.fromEntries(
        routing.locales.map((language) => [
          language,
          getLocalizedPathname(language, pathname),
        ]),
      ),
      "x-default": getLocalizedPathname(routing.defaultLocale, pathname),
    },
  };
}

/**
 * Same as getLocalizedAlternates, for a page whose path differs per language
 * (a reference build's slug is translated): each version is canonical on its
 * own path, declares every language's path, and x-default points at the
 * default locale's.
 */
export function getLocalizedAlternatesForPaths(
  locale: string,
  pathnamesByLocale: Readonly<Record<string, string>>,
): NonNullable<Metadata["alternates"]> {
  const pathFor = (language: string) =>
    getLocalizedPathname(language, pathnamesByLocale[language] ?? "/");
  return {
    canonical: pathFor(locale),
    languages: {
      ...Object.fromEntries(routing.locales.map((language) => [language, pathFor(language)])),
      "x-default": pathFor(routing.defaultLocale),
    },
  };
}
