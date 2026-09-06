import { routing } from "./routing";

/**
 * Prefixes a pathname with the given locale, matching the "as-needed"
 * localePrefix mode used by src/i18n/routing.ts: the default locale (fr)
 * stays unprefixed, any other locale gets a leading /<locale> segment.
 *
 * For use in code paths that render on both localized and non-localized
 * routes (e.g. the root layout's header/footer, the global not-found
 * page) — those aren't wrapped in NextIntlClientProvider, so they can't
 * rely on next-intl's Link/useLocale hooks. next-intl/server's getLocale()
 * still works there (it gracefully falls back to the default locale), so
 * combining it with this plain helper keeps those files free of any
 * context dependency.
 */
export function getLocalizedPathname(locale: string, pathname: string) {
  if (pathname === "/") {
    return locale === routing.defaultLocale ? "/" : `/${locale}`;
  }

  return locale === routing.defaultLocale ? pathname : `/${locale}${pathname}`;
}

/**
 * First segments of the routes that live outside src/app/[locale] and so
 * have no per-locale equivalent: the internal QA tool, the always-French
 * public share page, and the health probe. They still render the root
 * layout (and therefore the language selector), so switching language from
 * one of them has to fall back to the target locale's home page instead of
 * building a /<locale>/<segment> URL that would 404.
 */
const NON_LOCALIZED_ROUTE_SEGMENTS = new Set(["review", "build", "health"]);

/** Strips a non-default locale prefix, so "/en/builder" -> "/builder" and
 * "/en" -> "/". Leaves default-locale (unprefixed) paths untouched, and
 * never mistakes a path that merely starts with the locale's letters
 * (e.g. "/english") for a prefixed one. */
function stripLocalePrefix(pathname: string) {
  for (const locale of routing.locales) {
    if (locale === routing.defaultLocale) {
      continue;
    }

    if (pathname === `/${locale}`) {
      return "/";
    }

    if (pathname.startsWith(`/${locale}/`)) {
      return pathname.slice(locale.length + 1);
    }
  }

  return pathname;
}

/**
 * Narrows an untrusted value to a safe same-origin pathname, falling back
 * to "/" — the language selector round-trips the current pathname through
 * a form field, so it must never be able to drive an off-site redirect.
 */
export function parseInternalPathname(value: unknown) {
  if (typeof value !== "string") {
    return "/";
  }

  const pathname = value.trim().split(/[?#]/, 1)[0] ?? "";

  if (
    pathname.startsWith("/") &&
    !pathname.startsWith("//") &&
    !pathname.includes("\\") &&
    !/[\u0000-\u001F\u007F]/.test(pathname)
  ) {
    return pathname;
  }

  return "/";
}

/**
 * The equivalent of `pathname` in `targetLocale`, preserving the current
 * page rather than sending the visitor back to the home page — powers the
 * header's language selector.
 */
export function getLanguageSwitchPathname(
  pathname: string,
  targetLocale: string,
) {
  const basePath = stripLocalePrefix(
    pathname.startsWith("/") ? pathname : `/${pathname}`,
  );
  const firstSegment = basePath.split("/")[1] ?? "";

  return getLocalizedPathname(
    targetLocale,
    NON_LOCALIZED_ROUTE_SEGMENTS.has(firstSegment) ? "/" : basePath,
  );
}
