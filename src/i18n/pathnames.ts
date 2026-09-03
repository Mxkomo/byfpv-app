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
  return locale === routing.defaultLocale ? pathname : `/${locale}${pathname}`;
}
