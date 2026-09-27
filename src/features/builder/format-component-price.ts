// Page locale (next-intl: "fr" | "en") → number-format locale. Only the
// presentation changes (384,69 € on French pages, €384.69 on English ones):
// the currency stays EUR and amounts are never converted.
const PRICE_FORMAT_LOCALES: Readonly<Record<string, string>> = {
  fr: "fr-FR",
  en: "en-US",
};

const formatters = new Map<string, Intl.NumberFormat>();

function getPriceFormatter(locale: string, currency = "EUR") {
  const formatLocale = PRICE_FORMAT_LOCALES[locale] ?? PRICE_FORMAT_LOCALES.fr!;
  const key = `${formatLocale}:${currency}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(formatLocale, {
      style: "currency",
      currency,
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

/** Formats a known price for the page locale. A missing price is not
 * formatted here: callers show their translated "unknown price" label
 * (SpecValue.unknownPrice), so no hard-coded French text can reach an
 * English page. */
export function formatComponentPrice(priceCents: number, locale: string): string {
  return getPriceFormatter(locale).format(priceCents / 100);
}

/** Formats a price that may be unknown; `unknownLabel` is the caller's
 * translated SpecValue.unknownPrice (there is deliberately no default). */
export function formatNullableComponentPrice(
  priceCents: number | null,
  unknownLabel: string,
  locale: string,
): string {
  return priceCents === null
    ? unknownLabel
    : formatComponentPrice(priceCents, locale);
}

/** Formats an amount already in currency units (e.g. an offer's "37.19")
 * in its own currency, for the page locale. */
export function formatCurrencyAmount(
  amount: number,
  currency: string,
  locale: string,
): string {
  return getPriceFormatter(locale, currency).format(amount);
}
