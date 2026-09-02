export const SUPPORTED_MARKETS = [
  { countryCode: "FR", label: "France" },
  { countryCode: "BE", label: "Belgique" },
  { countryCode: "DE", label: "Allemagne" },
  { countryCode: "ES", label: "Espagne" },
  { countryCode: "IT", label: "Italie" },
  { countryCode: "NL", label: "Pays-Bas" },
  { countryCode: "PT", label: "Portugal" },
  { countryCode: "PL", label: "Pologne" },
] as const;

export type MarketCountryCode = (typeof SUPPORTED_MARKETS)[number]["countryCode"];

/** Markets actually covered by AliExpress Europe offers today. The public
 * header selector only proposes these — the remaining SUPPORTED_MARKETS
 * entries (e.g. PT, PL) stay selectable in the internal /review tooling for
 * QA ahead of a future rollout. */
export const PUBLIC_MARKET_SELECTOR_COUNTRY_CODES = [
  "FR",
  "BE",
  "DE",
  "ES",
  "IT",
  "NL",
] as const satisfies readonly MarketCountryCode[];

export const DEFAULT_MARKET_COUNTRY_CODE = "FR" satisfies MarketCountryCode;
export const MARKET_COOKIE_NAME = "byfpv_market";
export const MARKET_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type MarketSelectorOption = {
  value: MarketCountryCode;
  label: string;
  active: boolean;
};

export type MarketSelectorViewModel = {
  activeCountryCode: MarketCountryCode;
  activeLabel: string;
  options: MarketSelectorOption[];
};

export function parseMarketCountryCode(value: unknown): MarketCountryCode | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toUpperCase();

  if (!normalized) {
    return null;
  }

  return isMarketCountryCode(normalized) ? normalized : null;
}

export function isMarketCountryCode(value: unknown): value is MarketCountryCode {
  return (
    typeof value === "string" &&
    SUPPORTED_MARKETS.some((market) => market.countryCode === value)
  );
}

export function resolveMarketCountryCodePreference(value: unknown) {
  return parseMarketCountryCode(value) ?? DEFAULT_MARKET_COUNTRY_CODE;
}

export function getSupportedMarketLabel(countryCode: MarketCountryCode) {
  return (
    SUPPORTED_MARKETS.find((market) => market.countryCode === countryCode)?.label ??
    countryCode
  );
}

export function createMarketSelectorViewModel(
  activeCountryCode: MarketCountryCode,
  options?: { countryCodes?: readonly MarketCountryCode[] },
): MarketSelectorViewModel {
  const allowedCountryCodes = options?.countryCodes;

  return {
    activeCountryCode,
    activeLabel: getSupportedMarketLabel(activeCountryCode),
    options: SUPPORTED_MARKETS.filter(
      (market) =>
        allowedCountryCodes === undefined ||
        allowedCountryCodes.includes(market.countryCode),
    ).map((market) => ({
      value: market.countryCode,
      label: market.label,
      active: market.countryCode === activeCountryCode,
    })),
  };
}

export function parseMarketReturnPath(value: unknown) {
  if (typeof value !== "string") {
    return "/";
  }

  const path = value.trim().split(/[?#]/, 1)[0] ?? "";

  if (
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.includes("\\") &&
    !/[\u0000-\u001F\u007F]/.test(path)
  ) {
    return path;
  }

  return "/";
}

export function parseMarketActionInput(input: {
  countryCode: unknown;
  returnTo: unknown;
}):
  | {
      countryCode: MarketCountryCode;
      returnTo: string;
    }
  | null {
  const countryCode = parseMarketCountryCode(input.countryCode);

  if (!countryCode) {
    return null;
  }

  return {
    countryCode,
    returnTo: parseMarketReturnPath(input.returnTo),
  };
}
