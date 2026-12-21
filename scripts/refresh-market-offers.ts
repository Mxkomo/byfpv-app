import postgres, { type Sql } from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import {
  AliExpressError,
  isAliExpressMissingProductError,
  isAliExpressMissingSkuError,
} from "../src/server/aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../src/server/aliexpress/aliexpress-retry";
import { variantSourceUrl } from "../src/server/aliexpress/aliexpress-sku";
import {
  decideListingOfferMissingDetail,
  decideSingleVariantListingOffer,
  decideVariantOfferRefresh,
  type ListingSkuFallbackRead,
  type ListingSkuRead,
} from "../src/server/market-offer-refresh/variant-offer-refresh";
import type { VariantItem } from "../src/server/offer-matching/variant-axes";
import { variantOffersCloudStatement } from "../src/server/offer-matching/variant-offer-cloud-sql";
import {
  MISSING_PRODUCT_STREAK_THRESHOLD,
  nextOfferRefreshState,
  type OfferAvailabilityStatus,
  type OfferRefreshOutcome,
} from "../src/server/market-offer-refresh/missing-product-streak";
import {
  createRefreshBudget,
  DEFAULT_REFRESH_DEADLINE_MINUTES,
  DEFAULT_REFRESH_MAX_CALLS,
  planRefreshUnits,
  type RefreshUnit,
} from "../src/server/market-offer-refresh/refresh-plan";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import {
  getMarketCurrencyCode,
} from "../src/lib/market/market-currency";
import { parseMarketCountryCode } from "../src/lib/market/market-context";
import { normalizeProviderProductReviewPrice } from "../src/server/provider-product-review/provider-product-review-price";
import { normalizeProviderProductHttpUrl } from "../src/server/provider-product-review/provider-product-review-media";

const REQUIRED_EXECUTION_CONFIRMATION = "REFRESH-MARKET-OFFERS";
const RATE_LIMIT_DELAY_MS = 500;

type OfferKind = "component" | "bundle";

type OfferRow = {
  kind: OfferKind;
  id: string;
  targetId: string;
  slug: string;
  provider: string;
  externalProductId: string;
  countryCode: string;
  priceAmount: string | null;
  priceCurrency: string | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  availabilityStatus: OfferAvailabilityStatus;
  missingProductStreak: number;
  /** 'variant': priced from its own variant (SKU API), never the listing's cheapest. */
  offerScope: "listing" | "variant";
  providerVariantId: string | null;
  /** The variant's sku_id (private.provider_product_variants.external_variant_id). */
  skuId: string | null;
  /** The catalog item, to tell its variant on a listing the SKU API still serves. */
  item: VariantItem;
  packUnitCount: number | null;
  /** current_observed_at: the plan reads the oldest first. */
  observedAt: Date | null;
};

type CliArgs = {
  execute: boolean;
  allowRemote: boolean;
  /** --scope listing|variant: only that kind of offer (both by default). */
  scope: "listing" | "variant" | null;
  maxCalls: number;
  deadlineMinutes: number;
};

function parsePositiveIntegerFlag(argv: readonly string[], flag: string, fallback: number) {
  const index = argv.indexOf(flag);
  if (index < 0) return fallback;
  const value = Number(argv[index + 1]);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${flag} attend un entier positif.`);
  }
  return value;
}

function loadLocalEnvironment() {
  for (const path of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(path);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "";

      if (code !== "ENOENT") {
        throw error;
      }
    }
  }
}

function parseCliArgs(argv: readonly string[]): CliArgs {
  const flags = new Set(argv);
  const dryRun = flags.has("--dry-run");
  const execute = flags.has("--execute");
  const allowRemote = flags.has("--allow-remote");

  if (dryRun && execute) {
    throw new Error("Choisissez soit --dry-run, soit --execute, pas les deux.");
  }

  if (execute) {
    const confirmIndex = argv.indexOf("--confirm-local-write");
    const confirmValue = confirmIndex >= 0 ? argv[confirmIndex + 1] : undefined;

    if (confirmValue !== REQUIRED_EXECUTION_CONFIRMATION) {
      throw new Error(
        `--execute exige --confirm-local-write ${REQUIRED_EXECUTION_CONFIRMATION}.`,
      );
    }
  }

  const scopeIndex = argv.indexOf("--scope");
  const scope = scopeIndex >= 0 ? argv[scopeIndex + 1] : null;
  if (scope !== null && scope !== "listing" && scope !== "variant") {
    throw new Error("--scope attend listing ou variant.");
  }

  return {
    execute,
    allowRemote,
    scope,
    maxCalls: parsePositiveIntegerFlag(argv, "--max-calls", DEFAULT_REFRESH_MAX_CALLS),
    deadlineMinutes: parsePositiveIntegerFlag(argv, "--deadline-minutes", DEFAULT_REFRESH_DEADLINE_MINUTES),
  };
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function loadOffers(sql: Sql): Promise<OfferRow[]> {
  const componentRows = (await sql`
    select
      offer.id,
      offer.public_component_id as target_id,
      component.slug,
      offer.provider,
      offer.external_product_id,
      offer.country_code,
      offer.price_amount,
      offer.price_currency,
      offer.product_url,
      offer.affiliate_url,
      offer.current_observed_at,
      offer.availability_status,
      offer.missing_product_streak,
      offer.offer_scope,
      offer.provider_variant_id,
      variant.external_variant_id as sku_id,
      category.slug as category,
      component.brand,
      component.model,
      component.specifications,
      offer.pack_unit_count
    from public.component_market_offers offer
    left join private.provider_product_variants variant
      on variant.id = offer.provider_variant_id
    join public.components component
      on component.id = offer.public_component_id
    join public.component_categories category
      on category.id = component.category_id
    where offer.provider = 'aliexpress'
    order by component.slug, offer.country_code
  `) as Array<{
    id: string;
    slug: string;
    provider: string;
    external_product_id: string;
    country_code: string;
    price_amount: string | null;
    price_currency: string | null;
    product_url: string | null;
    affiliate_url: string | null;
    current_observed_at: Date | null;
    target_id: string;
    availability_status: OfferAvailabilityStatus;
    missing_product_streak: number;
    offer_scope: "listing" | "variant";
    provider_variant_id: string | null;
    sku_id: string | null;
    category: string;
    brand: string;
    model: string;
    specifications: Record<string, unknown>;
    pack_unit_count: number | null;
  }>;

  const bundleRows = (await sql`
    select
      offer.id,
      offer.public_bundle_id as target_id,
      bundle.slug,
      offer.provider,
      offer.external_product_id,
      offer.country_code,
      offer.price_amount,
      offer.price_currency,
      offer.product_url,
      offer.affiliate_url,
      offer.current_observed_at,
      offer.availability_status,
      offer.missing_product_streak,
      offer.offer_scope,
      offer.provider_variant_id,
      variant.external_variant_id as sku_id,
      'fc-esc-stack' as category,
      bundle.brand,
      bundle.model,
      '{}'::jsonb as specifications,
      null::integer as pack_unit_count
    from public.component_bundle_market_offers offer
    left join private.provider_product_variants variant
      on variant.id = offer.provider_variant_id
    join public.component_bundles bundle
      on bundle.id = offer.public_bundle_id
    where offer.provider = 'aliexpress'
    order by bundle.slug, offer.country_code
  `) as Array<{
    id: string;
    slug: string;
    provider: string;
    external_product_id: string;
    country_code: string;
    price_amount: string | null;
    price_currency: string | null;
    product_url: string | null;
    affiliate_url: string | null;
    current_observed_at: Date | null;
    target_id: string;
    availability_status: OfferAvailabilityStatus;
    missing_product_streak: number;
    offer_scope: "listing" | "variant";
    provider_variant_id: string | null;
    sku_id: string | null;
    category: string;
    brand: string;
    model: string;
    specifications: Record<string, unknown>;
    pack_unit_count: number | null;
  }>;

  const toOffer = (kind: OfferKind) => (row: (typeof componentRows)[number]): OfferRow => ({
    kind,
    id: row.id,
    targetId: row.target_id,
    slug: row.slug,
    provider: row.provider,
    externalProductId: row.external_product_id,
    countryCode: row.country_code,
    priceAmount: row.price_amount,
    priceCurrency: row.price_currency,
    productUrl: row.product_url,
    affiliateUrl: row.affiliate_url,
    availabilityStatus: row.availability_status,
    missingProductStreak: row.missing_product_streak,
    offerScope: row.offer_scope,
    providerVariantId: row.provider_variant_id,
    skuId: row.sku_id,
    item: { category: row.category, brand: row.brand, model: row.model, specifications: row.specifications ?? {} },
    packUnitCount: row.pack_unit_count,
    observedAt: row.current_observed_at,
  });

  return [...componentRows.map(toOffer("component")), ...bundleRows.map(toOffer("bundle"))];
}

type RefreshStateChange = "became-unavailable" | "revived" | null;

/**
 * Applique la règle "N réponses sans produit consécutives => indisponible"
 * (src/server/market-offer-refresh/missing-product-streak.ts) et, quand une
 * offre de composant devient indisponible sans qu'il reste d'autre offre
 * proposable, retire aussi le prix catalogue du composant : sinon les pages
 * retomberaient sur ce prix figé à l'import pour un produit introuvable.
 */
async function recordRefreshOutcome(
  sql: Sql,
  offer: OfferRow,
  outcome: OfferRefreshOutcome,
  execute: boolean,
): Promise<RefreshStateChange> {
  const current = {
    missingProductStreak: offer.missingProductStreak,
    availabilityStatus: offer.availabilityStatus,
  };
  const next = nextOfferRefreshState(current, outcome);

  if (
    next.missingProductStreak === current.missingProductStreak &&
    next.availabilityStatus === current.availabilityStatus
  ) {
    return null;
  }

  const change: RefreshStateChange =
    next.availabilityStatus === "unavailable" && current.availabilityStatus !== "unavailable"
      ? "became-unavailable"
      : current.availabilityStatus === "unavailable" && next.availabilityStatus !== "unavailable"
        ? "revived"
        : null;

  if (outcome === "product-missing") {
    console.info(
      `[${offer.slug}] annonce introuvable (${next.missingProductStreak}/${MISSING_PRODUCT_STREAK_THRESHOLD} réponses consécutives)` +
        (change === "became-unavailable" ? ` -> offre ${executeLabel(execute)}indisponible` : ""),
    );
  } else if (change === "revived") {
    console.info(`[${offer.slug}] annonce de nouveau servie -> offre ${executeLabel(execute)}proposable`);
  }

  if (!execute) {
    return change;
  }

  if (offer.kind === "component") {
    await sql`
      update public.component_market_offers
      set
        missing_product_streak = ${next.missingProductStreak},
        availability_status = ${next.availabilityStatus}
      where id = ${offer.id}
    `;

    if (change === "became-unavailable") {
      await sql`
        update public.components component
        set price_cents = null
        where component.id = ${offer.targetId}
          and component.price_cents is not null
          and not exists (
            select 1
            from public.component_market_offers other
            where other.public_component_id = component.id
              and other.availability_status <> 'unavailable'
          )
      `;
    }
  } else {
    await sql`
      update public.component_bundle_market_offers
      set
        missing_product_streak = ${next.missingProductStreak},
        availability_status = ${next.availabilityStatus}
      where id = ${offer.id}
    `;
  }

  return change;
}

async function markOfferObserved(sql: Sql, offer: OfferRow) {
  if (offer.kind === "component") {
    await sql`update public.component_market_offers set current_observed_at = now() where id = ${offer.id}`;
  } else {
    await sql`update public.component_bundle_market_offers set current_observed_at = now() where id = ${offer.id}`;
  }
}

function executeLabel(execute: boolean) {
  return execute ? "" : "serait ";
}

function formatPrice(amount: string | null, currency: string | null) {
  if (!amount || !currency) {
    return "—";
  }

  return `${amount} ${currency}`;
}

function computeChangePercent(before: string | null, after: string) {
  const beforeAmount = before ? Number(before) : null;
  const afterAmount = Number(after);

  if (beforeAmount === null || !Number.isFinite(beforeAmount) || beforeAmount === 0) {
    return null;
  }

  return ((afterAmount - beforeAmount) / beforeAmount) * 100;
}

function logPause(slug: string) {
  return (ms: number, attempt: number) =>
    console.info(`[${slug}] ApiCallLimit : pause de ${ms / 1000} s avant la tentative ${attempt + 1} (pas une disparition).`);
}

type AliExpressClient = ReturnType<typeof createAliExpressClient>;
type Market = NonNullable<ReturnType<typeof parseMarketCountryCode>>;
type RefreshBudget = ReturnType<typeof createRefreshBudget>;

type RefreshContext = {
  sql: Sql;
  client: AliExpressClient;
  budget: RefreshBudget;
  execute: boolean;
  counts: {
    checked: number;
    updated: number;
    errors: number;
    becameUnavailable: number;
    revived: number;
    converted: number;
  };
};

function countChange(context: RefreshContext, change: RefreshStateChange) {
  if (change === "became-unavailable") context.counts.becameUnavailable += 1;
  if (change === "revived") context.counts.revived += 1;
}

// Every API attempt, retries after ApiCallLimit included, spends the budget.
function callApi<T>(context: RefreshContext, slug: string, call: () => Promise<T>) {
  return withAliExpressCallLimitRetry(
    () => {
      context.budget.spend();
      return call();
    },
    { onPause: logPause(slug) },
  );
}

// Every variant of one listing (SKU API). A listing the SKU API does not
// know (15/405) is checked with productdetail.get: it does not cover every
// listing productdetail.get reads.
async function readListingSkus(
  context: RefreshContext,
  productId: string,
  market: Market,
  slug: string,
): Promise<ListingSkuRead> {
  try {
    const { result } = await callApi(context, slug, () =>
      context.client.getProductSkusForMarket({ productId, marketContext: { countryCode: market } }),
    );
    return { status: "found", listing: result };
  } catch (error) {
    if (!isAliExpressMissingSkuError(error)) return { status: "error" };
  }
  await sleep(RATE_LIMIT_DELAY_MS);
  try {
    await callApi(context, slug, () =>
      context.client.getProductDetailRecord({ productId, targetCurrency: getMarketCurrencyCode(market), shipToCountry: market }),
    );
    return { status: "unknown-to-sku-api", productDetail: "found" };
  } catch (error) {
    return { status: "unknown-to-sku-api", productDetail: isAliExpressMissingProductError(error) ? "missing" : "error" };
  }
}

// One SKU read of a listing offer's listing: on its rotation day it tells
// whether the listing sells ONE variant that is the item (the offer is then
// converted to the variant level, decideSingleVariantListingOffer); any day,
// it answers when productdetail.get calls the listing gone
// (decideListingOfferMissingDetail).
async function readListingSkuOnce(
  context: RefreshContext,
  productId: string,
  market: Market,
  slug: string,
): Promise<ListingSkuFallbackRead> {
  try {
    const { result } = await callApi(context, slug, () =>
      context.client.getProductSkusForMarket({ productId, marketContext: { countryCode: market } }),
    );
    return { status: "found", listing: result };
  } catch (error) {
    return { status: isAliExpressMissingSkuError(error) ? "missing" : "error" };
  }
}

async function refreshListingOffer(context: RefreshContext, offer: OfferRow, checkSingleVariant: boolean) {
  const { sql, execute, counts } = context;
  counts.checked += 1;

  const market = parseMarketCountryCode(offer.countryCode);

  if (!market) {
    counts.errors += 1;
    console.error(`[${offer.slug}] ERREUR : marché ${offer.countryCode} invalide.`);
    return;
  }

  let skuRead: ListingSkuFallbackRead | null = null;

  if (checkSingleVariant) {
    skuRead = await readListingSkuOnce(context, offer.externalProductId, market, offer.slug);
    const single = decideSingleVariantListingOffer({
      read: skuRead,
      item: offer.item,
      packUnitCount: offer.packUnitCount,
      expectedCurrency: getMarketCurrencyCode(market),
    });
    if (single.status === "convert" && skuRead.status === "found") {
      // As reliable as a variant offer: converted, priced by its one variant,
      // so that the cheapest of equally reliable offers wins in the Builder.
      counts.converted += 1;
      console.info(
        `[${offer.slug}] annonce à une seule variante « ${single.variant.label} » : ${formatPrice(offer.priceAmount, offer.priceCurrency)} -> ` +
          `${formatPrice(single.price.amount, single.price.currency)}, ${executeLabel(execute)}passée au niveau de la variante`,
      );
      if (execute) {
        await sql.unsafe(
          variantOffersCloudStatement(
            [
              {
                proposalId: offer.id,
                kind: offer.kind,
                slug: offer.slug,
                category: offer.item.category,
                externalProductId: offer.externalProductId,
                skuId: single.variant.skuId,
                countryCode: offer.countryCode,
                listingTitle: skuRead.listing.title,
                variantLabel: single.variant.label,
                variantProperties: single.variant.properties,
                priceAmount: single.price.amount,
                priceCurrency: single.price.currency,
                affiliateUrl: offer.affiliateUrl,
                packUnitCount: single.packUnitCount,
                snapshot: { source: "aliexpress.affiliate.product.sku.detail.get", ship_to_country: offer.countryCode, target_language: "EN", ...skuRead.listing },
                readAt: new Date(),
              },
            ],
            `daily refresh: single-variant listing ${offer.externalProductId}`,
          ),
        );
      }
      return;
    }
    await sleep(RATE_LIMIT_DELAY_MS);
  }

  try {
    const record = await callApi(context, offer.slug, () =>
      context.client.getProductDetailRecord({
        productId: offer.externalProductId,
        targetCurrency: getMarketCurrencyCode(market),
        shipToCountry: market,
      }),
    );

    if (record.normalized.externalId !== offer.externalProductId) {
      counts.errors += 1;
      console.error(
        `[${offer.slug}] ERREUR : identifiant produit renvoyé (${record.normalized.externalId}) différent de celui attendu (${offer.externalProductId}).`,
      );
      return;
    }

    countChange(context, await recordRefreshOutcome(sql, offer, "product-found", execute));

    const freshPrice = normalizeProviderProductReviewPrice(
      record.normalized.price ?? { amount: null, currency: null },
    );

    if (!freshPrice) {
      counts.errors += 1;
      console.error(`[${offer.slug}] ERREUR : prix indisponible dans la réponse AliExpress.`);
      return;
    }

    const priceChanged =
      freshPrice.amount !== offer.priceAmount ||
      freshPrice.currency !== offer.priceCurrency;

    if (!priceChanged) {
      console.info(
        `[${offer.slug}] ${formatPrice(offer.priceAmount, offer.priceCurrency)} (inchangé)`,
      );
      // A successful read is an observation even when the price didn't
      // move: current_observed_at is what the site's 7-day freshness rule
      // reads (BUILDER_PUBLIC_MARKET_OFFER_PRICE_MAX_AGE_DAYS). Skipping
      // it left 82 offers read fine every day looking 2–5 weeks old.
      if (execute) {
        await markOfferObserved(sql, offer);
      }
      return;
    }

    // The affiliate link does not depend on the price (as for variant
    // offers below): generated only when the offer has none. Regenerating it
    // on every price change cost 142 calls on 2026-12-21.
    let affiliateUrl = offer.affiliateUrl;
    const freshProductUrl =
      normalizeProviderProductHttpUrl(record.normalized.productUrl) ?? offer.productUrl;

    if (!affiliateUrl && freshProductUrl) {
      await sleep(RATE_LIMIT_DELAY_MS);

      try {
        const links = await callApi(context, offer.slug, () =>
          context.client.generateAffiliateLinks({
            sourceUrls: [freshProductUrl],
            shipToCountry: market,
          }),
        );

        if (links[0]) {
          affiliateUrl = links[0].affiliateUrl;
        }
      } catch (linkError) {
        console.error(
          `[${offer.slug}] AVERTISSEMENT : génération du lien affilié impossible (${
            linkError instanceof AliExpressError ? linkError.message : "erreur inconnue"
          }).`,
        );
      }
    }

    const changePercent = computeChangePercent(offer.priceAmount, freshPrice.amount);
    const changePercentLabel =
      changePercent !== null && Math.abs(changePercent) > 1
        ? ` (${changePercent > 0 ? "+" : ""}${changePercent.toFixed(1)}%)`
        : "";

    console.info(
      `[${offer.slug}] ${formatPrice(offer.priceAmount, offer.priceCurrency)} -> ${formatPrice(
        freshPrice.amount,
        freshPrice.currency,
      )}${changePercentLabel}`,
    );
    counts.updated += 1;

    if (execute) {
      const table = offer.kind === "component" ? sql`public.component_market_offers` : sql`public.component_bundle_market_offers`;
      await sql`
        update ${table}
        set
          price_amount = ${freshPrice.amount},
          price_currency = ${freshPrice.currency},
          affiliate_url = ${affiliateUrl},
          current_observed_at = now()
        where id = ${offer.id}
      `;
    }
  } catch (error) {
    if (isAliExpressMissingProductError(error)) {
      if (!skuRead) {
        await sleep(RATE_LIMIT_DELAY_MS);
        skuRead = await readListingSkuOnce(context, offer.externalProductId, market, offer.slug);
      }
      const fallback = decideListingOfferMissingDetail({
        read: skuRead,
        item: offer.item,
        packUnitCount: offer.packUnitCount,
        expectedCurrency: getMarketCurrencyCode(market),
      });

      if (fallback.outcome === "product-found") {
        // Still served: alive, its streak back to 0. Its price and date
        // move only when the item's own variant was read.
        countChange(context, await recordRefreshOutcome(sql, offer, "product-found", execute));
        const price = fallback.price;
        const changed = price !== null && (price.amount !== offer.priceAmount || price.currency !== offer.priceCurrency);
        console.info(
          `[${offer.slug}] détail produit sans produit, ${fallback.note}` +
            (price ? ` : ${formatPrice(offer.priceAmount, offer.priceCurrency)}${changed ? ` -> ${formatPrice(price.amount, price.currency)}` : " (inchangé)"}` : ""),
        );
        if (changed) counts.updated += 1;
        if (price && execute) {
          const table = offer.kind === "component" ? sql`public.component_market_offers` : sql`public.component_bundle_market_offers`;
          await sql`
            update ${table}
            set price_amount = ${price.amount}, price_currency = ${price.currency}, current_observed_at = now()
            where id = ${offer.id}
          `;
        }
        return;
      }

      if (fallback.outcome === "product-missing") {
        countChange(context, await recordRefreshOutcome(sql, offer, "product-missing", execute));
      } else {
        console.info(`[${offer.slug}] ${fallback.note} : absence non comptée`);
      }
    }

    counts.errors += 1;
    console.error(
      `[${offer.slug}] ERREUR : ${
        error instanceof AliExpressError ? error.message : "erreur inconnue"
      }`,
    );
  }
}

// One SKU call per listing serves every variant offer on it.
async function refreshVariantListing(context: RefreshContext, group: OfferRow[]) {
  const { sql, execute, counts } = context;
  const first = group[0]!;
  const market = parseMarketCountryCode(first.countryCode);
  if (!market) {
    counts.errors += group.length;
    console.error(`[${first.slug}] ERREUR : marché ${first.countryCode} invalide.`);
    return;
  }
  counts.checked += group.length;
  const read = await readListingSkus(context, first.externalProductId, market, first.slug);
  for (const offer of group) {
    if (!offer.skuId || !offer.providerVariantId) {
      counts.errors += 1;
      console.error(`[${offer.slug}] ERREUR : offre de variante sans variante enregistrée.`);
      continue;
    }
    const decision = decideVariantOfferRefresh({ skuId: offer.skuId, read, expectedCurrency: getMarketCurrencyCode(market) });
    if (decision.outcome === "product-missing") console.info(`[${offer.slug}] ${decision.note}`);
    countChange(context, await recordRefreshOutcome(sql, offer, decision.outcome, execute));
    if (decision.outcome !== "product-found") {
      if (decision.outcome === "inconclusive") {
        counts.errors += 1;
        console.error(`[${offer.slug}] ERREUR : ${decision.note} (offre de variante non relue).`);
      }
      continue;
    }
    if (!decision.price) {
      counts.errors += 1;
      console.error(`[${offer.slug}] ERREUR : ${decision.note}.`);
      continue;
    }
    // The variant link (link.generate on ?sku_id=) does not depend on the
    // price: generated only when the offer has none.
    let affiliateUrl = offer.affiliateUrl;
    if (!affiliateUrl) {
      await sleep(RATE_LIMIT_DELAY_MS);
      try {
        const links = await callApi(context, offer.slug, () =>
          context.client.generateAffiliateLinks({ sourceUrls: [variantSourceUrl(offer.externalProductId, offer.skuId!)], shipToCountry: market }),
        );
        affiliateUrl = links[0]?.affiliateUrl ?? null;
      } catch {
        console.error(`[${offer.slug}] AVERTISSEMENT : lien affilié de la variante impossible à générer.`);
      }
    }
    const changed = decision.price.amount !== offer.priceAmount || decision.price.currency !== offer.priceCurrency || affiliateUrl !== offer.affiliateUrl;
    console.info(
      `[${offer.slug}] ${decision.note} : ${formatPrice(offer.priceAmount, offer.priceCurrency)}` +
        (changed ? ` -> ${formatPrice(decision.price.amount, decision.price.currency)}` : " (inchangé)"),
    );
    if (changed) counts.updated += 1;
    if (!execute) continue;
    const table = offer.kind === "component" ? sql`public.component_market_offers` : sql`public.component_bundle_market_offers`;
    await sql`
      update ${table}
      set price_amount = ${decision.price.amount}, price_currency = ${decision.price.currency},
          affiliate_url = ${affiliateUrl}, current_observed_at = now()
      where id = ${offer.id}
    `;
    await sql`
      update private.provider_product_variants
      set price_amount = ${decision.price.amount}, price_currency = ${decision.price.currency},
          affiliate_url = coalesce(${affiliateUrl}, affiliate_url), observed_at = now(), updated_at = now()
      where id = ${offer.providerVariantId}
    `;
  }
}

function unitOfferCount(unit: RefreshUnit<OfferRow>) {
  return unit.kind === "listing" ? 1 : unit.offers.length;
}

async function main() {
  const startedAt = Date.now();
  loadLocalEnvironment();
  const cli = parseCliArgs(process.argv.slice(2));
  const dbConfig = loadProductIngestionDatabaseConfig(process.env);

  if (!isLocalProductIngestionDatabase(dbConfig) && !cli.allowRemote) {
    throw new Error(
      "Rafraîchissement refusé : DATABASE_URL doit être locale (ou passer --allow-remote explicitement).",
    );
  }

  const aliexpressConfig = loadAliExpressConfig(process.env);
  const client = createAliExpressClient({ config: aliexpressConfig });
  const sql = postgres(dbConfig.databaseUrl, { max: 1 });
  const budget = createRefreshBudget({ maxCalls: cli.maxCalls, deadlineMinutes: cli.deadlineMinutes, startedAt });
  const context: RefreshContext = {
    sql,
    client,
    budget,
    execute: cli.execute,
    counts: { checked: 0, updated: 0, errors: 0, becameUnavailable: 0, revived: 0, converted: 0 },
  };

  console.info(`Mode : ${cli.execute ? "execute" : "dry-run"}`);
  console.info(`Budget : ${cli.maxCalls} appels API, échéance ${cli.deadlineMinutes} min`);

  let skippedUnavailable = 0;
  let postponedOffers = 0;
  let stopReason: ReturnType<RefreshBudget["stopReason"]> = null;

  try {
    const plan = planRefreshUnits(await loadOffers(sql), new Date(), { scope: cli.scope });
    skippedUnavailable = plan.skippedUnavailable;
    const listingUnits = plan.units.filter((unit) => unit.kind === "listing").length;

    console.info(
      `Offres à vérifier : ${listingUnits} au niveau de l'annonce, ` +
        `${plan.units.length - listingUnits} annonce(s) d'offres de variante ; ` +
        `${skippedUnavailable} offre(s) indisponible(s) laissée(s) à leur jour de rotation`,
    );

    for (const [index, unit] of plan.units.entries()) {
      stopReason = budget.stopReason();
      if (stopReason) {
        postponedOffers = plan.units.slice(index).reduce((total, rest) => total + unitOfferCount(rest), 0);
        break;
      }
      if (index > 0) await sleep(RATE_LIMIT_DELAY_MS);

      if (unit.kind === "listing") {
        await refreshListingOffer(context, unit.offer, unit.checkSingleVariant);
      } else {
        await refreshVariantListing(context, unit.offers);
      }
    }
  } finally {
    await sql.end({ timeout: 5 });
  }

  const { counts } = context;
  console.info("");
  console.info("=== Résumé ===");
  console.info(`Offres vérifiées : ${counts.checked}`);
  console.info(
    `Offres ${cli.execute ? "mises à jour" : "qui seraient mises à jour"} : ${counts.updated}`,
  );
  console.info(`Erreurs : ${counts.errors}`);
  console.info(
    `Offres ${cli.execute ? "passées" : "qui passeraient"} indisponibles : ${counts.becameUnavailable}`,
  );
  console.info(
    `Offres ${cli.execute ? "redevenues" : "qui redeviendraient"} proposables : ${counts.revived}`,
  );
  console.info(
    `Offres d'annonce à une seule variante ${cli.execute ? "passées" : "qui passeraient"} au niveau de la variante : ${counts.converted}`,
  );
  console.info(`Offres indisponibles laissées à leur jour de rotation : ${skippedUnavailable}`);
  console.info(`Appels API (nouvelles tentatives comprises) : ${budget.calls}`);
  console.info(`Durée : ${((Date.now() - startedAt) / 60_000).toFixed(1)} min`);
  if (stopReason) {
    console.info(
      `Arrêt anticipé (${stopReason === "calls" ? `budget de ${cli.maxCalls} appels atteint` : `échéance de ${cli.deadlineMinutes} min atteinte`}) : ` +
        `${postponedOffers} offre(s) reportée(s), relues en premier à la prochaine exécution.`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Rafraîchissement impossible.");
  process.exitCode = 1;
});
