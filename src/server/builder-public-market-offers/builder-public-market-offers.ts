import { z } from "zod";
import {
  getMarketCurrencyCode,
  type MarketCurrencyCode,
} from "../../lib/market/market-currency";
import {
  isMarketCountryCode,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import type {
  BuilderPublicMarketOffer,
  BuilderPublicMarketOfferAvailability,
  BuilderPublicMarketOfferScope,
  BuilderPublicMarketOfferTarget,
} from "../../features/builder/builder-public-market-offer";
import {
  indexBestBuilderPublicMarketOffers,
  isBuilderPublicMarketOfferReadTooLongAgo,
} from "../../features/builder/builder-public-market-offer";
import { getBuilderRequiredUnitCount } from "../../features/builder/builder-quantities";

const PublicOfferRowSchema = z
  .object({
    offer_id: z.string().uuid(),
    target_type: z.enum(["component", "bundle"]),
    target_id: z.string().uuid(),
    offer_scope: z.enum(["listing", "variant", "catalog-item"]),
    provider_variant_id: z.string().uuid().nullable(),
    provider: z.string().trim().min(1),
    external_product_id: z.string().trim().min(1),
    country_code: z.string(),
    availability_status: z.enum(["available", "unavailable", "unknown"]),
    price_amount: z.string().nullable(),
    price_currency: z.string().nullable(),
    affiliate_url: z.string().nullable(),
    updated_at: z.date(),
    // When the price was last read from the provider (current_observed_at)
    // — updated_at also moves on bookkeeping updates. Optional for callers
    // that don't read it.
    observed_at: z.date().nullable().optional(),
    target_is_active: z.boolean(),
    // Parts sold for price_amount (propeller and motor lots); null when the
    // listing doesn't say. Optional: bundle offers have no such column.
    pack_unit_count: z.number().int().positive().nullable().optional(),
    // The target's catalog category ("fc-esc-stack" for a bundle), to know
    // how many parts one build needs from it. Null for a withdrawn target.
    target_category: z.string().nullable().optional(),
  })
  .strict();

export type BuilderPublicMarketOfferRow = z.input<typeof PublicOfferRowSchema>;

export type BuilderPublicMarketOfferRedirectSource = Readonly<{
  offerId: string;
  targetType: BuilderPublicMarketOfferTarget;
  targetId: string;
  market: MarketCountryCode;
  currency: MarketCurrencyCode | null;
  availability: BuilderPublicMarketOfferAvailability;
  affiliateUrl: string | null;
  targetIsActive: boolean;
}>;

export type BuilderPublicMarketOffersRepository = Readonly<{
  loadForMarket(
    market: MarketCountryCode,
  ): Promise<readonly BuilderPublicMarketOfferRow[]>;
  loadRedirectSource(
    offerId: string,
  ): Promise<readonly BuilderPublicMarketOfferRow[]>;
  loadForTarget(input: {
    targetType: BuilderPublicMarketOfferTarget;
    targetId: string;
    market: MarketCountryCode;
  }): Promise<readonly BuilderPublicMarketOfferRow[]>;
}>;

export type BuilderPublicComponentMarketOffer = Readonly<{
  id: string;
  provider: string;
  externalProductId: string;
  offerScope: BuilderPublicMarketOfferScope;
  priceAmount: string | null;
  priceCurrency: string | null;
  affiliateUrl: string | null;
  availability: BuilderPublicMarketOfferAvailability;
  packUnitCount: number | null;
  requiredUnitCount: number;
}>;

export class BuilderPublicMarketOffersError extends Error {
  constructor(
    readonly code: "invalid-data" | "repository-error",
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "BuilderPublicMarketOffersError";
  }
}

function parsePriceCents(amount: string | null, currency: string | null) {
  if (amount === null && currency === null) return null;
  if (
    amount === null ||
    currency === null ||
    !/^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.test(amount)
  ) {
    throw new BuilderPublicMarketOffersError(
      "invalid-data",
      "Prix public incohérent.",
    );
  }

  const [integer, fraction = ""] = amount.split(".");
  const cents =
    BigInt(integer) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new BuilderPublicMarketOffersError(
      "invalid-data",
      "Prix public hors limites.",
    );
  }
  return Number(cents);
}

function mapAvailability(
  status: "available" | "unavailable" | "unknown",
): BuilderPublicMarketOfferAvailability {
  switch (status) {
    case "available":
      return "in-stock";
    case "unavailable":
      return "out-of-stock";
    case "unknown":
      return "unknown";
  }
}

function hasSafeHttpUrl(value: string | null) {
  if (value === null) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function parseRow(row: BuilderPublicMarketOfferRow) {
  const parsed = PublicOfferRowSchema.safeParse(row);
  if (!parsed.success || !isMarketCountryCode(parsed.data.country_code)) {
    throw new BuilderPublicMarketOffersError(
      "invalid-data",
      "Offre publique invalide.",
    );
  }
  const market = parsed.data.country_code;
  // Components can only ever be listing/variant (private.provider_product_market_offers'
  // own check constraint forbids catalog-item). Bundles can be any of the
  // three: component_bundle_market_offers preserves whatever scope the
  // underlying provider offer had (listing/variant) at publish time, or
  // catalog-item for a bundle-specific price with no single provider offer
  // behind it — see migrations 20260731213925 and 20260801090000.
  const hasValidTarget =
    (parsed.data.offer_scope === "listing" &&
      parsed.data.provider_variant_id === null) ||
    (parsed.data.offer_scope === "variant" &&
      parsed.data.provider_variant_id !== null) ||
    (parsed.data.target_type === "bundle" &&
      parsed.data.offer_scope === "catalog-item" &&
      parsed.data.provider_variant_id === null);

  if (!hasValidTarget) {
    throw new BuilderPublicMarketOffersError(
      "invalid-data",
      "Portée d’offre publique incohérente avec sa cible.",
    );
  }
  const expectedCurrency = getMarketCurrencyCode(market);
  if (
    parsed.data.price_currency !== null &&
    parsed.data.price_currency !== expectedCurrency
  ) {
    throw new BuilderPublicMarketOffersError(
      "invalid-data",
      "Devise publique incohérente avec le marché.",
    );
  }
  return {
    ...parsed.data,
    market,
    currency:
      parsed.data.price_currency === null ? null : expectedCurrency,
    priceCents: parsePriceCents(
      parsed.data.price_amount,
      parsed.data.price_currency,
    ),
    availability: mapAvailability(parsed.data.availability_status),
    affiliateUrlAvailable: hasSafeHttpUrl(parsed.data.affiliate_url),
  };
}

export function mapBuilderPublicMarketOfferRow(
  row: BuilderPublicMarketOfferRow,
): BuilderPublicMarketOffer {
  const parsed = parseRow(row);
  const currency = getMarketCurrencyCode(parsed.market);

  return {
    id: parsed.offer_id,
    targetType: parsed.target_type,
    targetId: parsed.target_id,
    scope: parsed.offer_scope,
    provider: parsed.provider,
    market: parsed.market,
    currency,
    priceCents: parsed.priceCents,
    originalPriceCents: null,
    shippingPriceCents: null,
    totalPriceCents: null,
    sellerName: null,
    availability: parsed.availability,
    affiliateUrlAvailable: parsed.affiliateUrlAvailable,
    isActive: parsed.target_is_active,
    updatedAt: parsed.updated_at.toISOString(),
    observedAt: parsed.observed_at?.toISOString() ?? null,
    packUnitCount: parsed.pack_unit_count ?? null,
    requiredUnitCount: getBuilderRequiredUnitCount(parsed.target_category),
  };
}

/** One invalid row (bad currency/scope/etc — see parseRow) must never take
 * down every other offer on the market with it: this used to be a plain
 * `rows.map(mapBuilderPublicMarketOfferRow)`, so a single bad row's thrown
 * BuilderPublicMarketOffersError propagated out of the whole batch. Every
 * caller wraps loadBestBuilderPublicMarketOffers in a try/catch that
 * silently falls back to "no offers at all" (see e.g.
 * src/app/[locale]/components/[category]/page.tsx), so one bad row meant no
 * prices anywhere on the site — confirmed live in production on
 * 2026-09-19 by two manually-inserted offers with a USD price under the
 * FR (EUR) market. Skips and logs the offending row instead (visibly,
 * unlike the silent per-page catch) so the rest of the market's offers
 * still load. */
export async function loadBuilderPublicMarketOffers({
  repository,
  market,
}: {
  repository: BuilderPublicMarketOffersRepository;
  market: MarketCountryCode;
}) {
  const rows = await repository.loadForMarket(market);
  const now = new Date();
  return rows.flatMap((row) => {
    // Not re-read for over a week: never shown with its old price.
    if (isBuilderPublicMarketOfferReadTooLongAgo(row.observed_at, now)) return [];
    try {
      return [mapBuilderPublicMarketOfferRow(row)];
    } catch (error) {
      console.error(
        `Offre publique ignorée (offer_id=${row.offer_id}, cible=${row.target_type}:${row.target_id}) : donnée invalide.`,
        error,
      );
      return [];
    }
  });
}

export async function loadBestBuilderPublicMarketOffers({
  repository,
  market,
}: {
  repository: BuilderPublicMarketOffersRepository;
  market: MarketCountryCode;
}) {
  const offers = await loadBuilderPublicMarketOffers({ repository, market });
  return indexBestBuilderPublicMarketOffers({
    offers,
    market,
    currency: getMarketCurrencyCode(market),
  });
}

function comparePriceAmounts(
  left: Pick<BuilderPublicComponentMarketOffer, "priceAmount" | "priceCurrency">,
  right: Pick<BuilderPublicComponentMarketOffer, "priceAmount" | "priceCurrency">,
) {
  const leftCents = parsePriceCents(left.priceAmount, left.priceCurrency);
  const rightCents = parsePriceCents(right.priceAmount, right.priceCurrency);
  if (leftCents === null && rightCents === null) return 0;
  if (leftCents === null) return 1;
  if (rightCents === null) return -1;
  return leftCents - rightCents;
}

/**
 * All active, available offers for one component or bundle on one market,
 * cheapest first — for the "compare prices" table (unlike
 * loadBestBuilderPublicMarketOffers, which collapses to a single best offer
 * for the "best offer" callout). Out-of-stock offers (listing removed by the
 * seller) are left out entirely: no price, no link to a dead page.
 */
export async function getAllComponentMarketOffers({
  repository,
  targetType,
  targetId,
  market,
}: {
  repository: BuilderPublicMarketOffersRepository;
  targetType: BuilderPublicMarketOfferTarget;
  targetId: string;
  market: MarketCountryCode;
}): Promise<readonly BuilderPublicComponentMarketOffer[]> {
  const rows = await repository.loadForTarget({ targetType, targetId, market });
  const now = new Date();
  return rows
    .map(parseRow)
    .filter(
      (parsed) =>
        parsed.target_is_active &&
        parsed.availability !== "out-of-stock" &&
        !isBuilderPublicMarketOfferReadTooLongAgo(parsed.observed_at, now),
    )
    .map(
      (parsed): BuilderPublicComponentMarketOffer => ({
        id: parsed.offer_id,
        provider: parsed.provider,
        externalProductId: parsed.external_product_id,
        offerScope: parsed.offer_scope,
        priceAmount: parsed.price_amount,
        priceCurrency: parsed.price_currency,
        affiliateUrl: parsed.affiliate_url,
        availability: parsed.availability,
        packUnitCount: parsed.pack_unit_count ?? null,
        requiredUnitCount: getBuilderRequiredUnitCount(parsed.target_category),
      }),
    )
    .sort(comparePriceAmounts);
}

export async function loadBuilderPublicMarketOfferRedirectSource({
  repository,
  offerId,
}: {
  repository: BuilderPublicMarketOffersRepository;
  offerId: string;
}): Promise<BuilderPublicMarketOfferRedirectSource | null> {
  if (!z.string().uuid().safeParse(offerId).success) return null;
  const rows = await repository.loadRedirectSource(offerId);
  if (rows.length === 0) return null;
  if (rows.length !== 1) {
    throw new BuilderPublicMarketOffersError(
      "invalid-data",
      "Identifiant d’offre public ambigu.",
    );
  }
  const parsed = parseRow(rows[0]!);
  return {
    offerId: parsed.offer_id,
    targetType: parsed.target_type,
    targetId: parsed.target_id,
    market: parsed.market,
    currency: parsed.currency,
    // A listing not re-read for over a week is treated as gone: never a
    // redirect to a page that may no longer exist.
    availability: isBuilderPublicMarketOfferReadTooLongAgo(parsed.observed_at, new Date())
      ? "out-of-stock"
      : parsed.availability,
    affiliateUrl: parsed.affiliate_url,
    targetIsActive: parsed.target_is_active,
  };
}

export function getSafeBuilderPublicMarketOfferRedirectUrl(value: string | null) {
  if (value === null) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url
      : null;
  } catch {
    return null;
  }
}
