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
};

type CliArgs = {
  execute: boolean;
  allowRemote: boolean;
  /** --scope listing|variant: only that kind of offer (both by default). */
  scope: "listing" | "variant" | null;
};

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

  return { execute, allowRemote, scope };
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

// Every variant of one listing (SKU API). A listing the SKU API does not
// know (15/405) is checked with productdetail.get: it does not cover every
// listing productdetail.get reads.
async function readListingSkus(
  client: ReturnType<typeof createAliExpressClient>,
  productId: string,
  market: NonNullable<ReturnType<typeof parseMarketCountryCode>>,
  slug: string,
): Promise<ListingSkuRead> {
  try {
    const { result } = await withAliExpressCallLimitRetry(
      () => client.getProductSkusForMarket({ productId, marketContext: { countryCode: market } }),
      { onPause: logPause(slug) },
    );
    return { status: "found", listing: result };
  } catch (error) {
    if (!isAliExpressMissingSkuError(error)) return { status: "error" };
  }
  await sleep(RATE_LIMIT_DELAY_MS);
  try {
    await withAliExpressCallLimitRetry(
      () => client.getProductDetailRecord({ productId, targetCurrency: getMarketCurrencyCode(market), shipToCountry: market }),
      { onPause: logPause(slug) },
    );
    return { status: "unknown-to-sku-api", productDetail: "found" };
  } catch (error) {
    return { status: "unknown-to-sku-api", productDetail: isAliExpressMissingProductError(error) ? "missing" : "error" };
  }
}

// Every listing offer is read once by the SKU API: a listing with ONE variant
// that is the item converts the offer to the variant level
// (decideSingleVariantListingOffer); otherwise the same read answers when
// productdetail.get calls the listing gone (decideListingOfferMissingDetail).
async function readListingSkuOnce(
  client: ReturnType<typeof createAliExpressClient>,
  productId: string,
  market: NonNullable<ReturnType<typeof parseMarketCountryCode>>,
  slug: string,
): Promise<ListingSkuFallbackRead> {
  try {
    const { result } = await withAliExpressCallLimitRetry(
      () => client.getProductSkusForMarket({ productId, marketContext: { countryCode: market } }),
      { onPause: logPause(slug) },
    );
    return { status: "found", listing: result };
  } catch (error) {
    return { status: isAliExpressMissingSkuError(error) ? "missing" : "error" };
  }
}

async function main() {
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

  console.info(`Mode : ${cli.execute ? "execute" : "dry-run"}`);

  let checkedCount = 0;
  let updatedCount = 0;
  let errorCount = 0;
  let becameUnavailableCount = 0;
  let revivedCount = 0;
  let convertedCount = 0;
  const countChange = (change: RefreshStateChange) => {
    if (change === "became-unavailable") becameUnavailableCount += 1;
    if (change === "revived") revivedCount += 1;
  };

  try {
    const allOffers = await loadOffers(sql);
    // Variant offers are priced from their own variant (SKU API), never from
    // productdetail.get's cheapest price: they have their own pass below.
    const offers = cli.scope === "variant" ? [] : allOffers.filter((offer) => offer.offerScope === "listing");
    const variantOffers = cli.scope === "listing" ? [] : allOffers.filter((offer) => offer.offerScope === "variant");

    console.info(`Offres à vérifier : ${offers.length} au niveau de l'annonce, ${variantOffers.length} au niveau de la variante`);

    for (const offer of offers) {
      if (checkedCount > 0) {
        await sleep(RATE_LIMIT_DELAY_MS);
      }

      checkedCount += 1;

      const market = parseMarketCountryCode(offer.countryCode);

      if (!market) {
        errorCount += 1;
        console.error(`[${offer.slug}] ERREUR : marché ${offer.countryCode} invalide.`);
        continue;
      }

      const skuRead = await readListingSkuOnce(client, offer.externalProductId, market, offer.slug);
      const single = decideSingleVariantListingOffer({
        read: skuRead,
        item: offer.item,
        packUnitCount: offer.packUnitCount,
        expectedCurrency: getMarketCurrencyCode(market),
      });
      if (single.status === "convert" && skuRead.status === "found") {
        // As reliable as a variant offer: converted, priced by its one variant,
        // so that the cheapest of equally reliable offers wins in the Builder.
        convertedCount += 1;
        console.info(
          `[${offer.slug}] annonce à une seule variante « ${single.variant.label} » : ${formatPrice(offer.priceAmount, offer.priceCurrency)} -> ` +
            `${formatPrice(single.price.amount, single.price.currency)}, ${executeLabel(cli.execute)}passée au niveau de la variante`,
        );
        if (cli.execute) {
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
        continue;
      }
      await sleep(RATE_LIMIT_DELAY_MS);

      try {
        const record = await withAliExpressCallLimitRetry(
          () =>
            client.getProductDetailRecord({
              productId: offer.externalProductId,
              targetCurrency: getMarketCurrencyCode(market),
              shipToCountry: market,
            }),
          { onPause: logPause(offer.slug) },
        );

        if (record.normalized.externalId !== offer.externalProductId) {
          errorCount += 1;
          console.error(
            `[${offer.slug}] ERREUR : identifiant produit renvoyé (${record.normalized.externalId}) différent de celui attendu (${offer.externalProductId}).`,
          );
          continue;
        }

        countChange(await recordRefreshOutcome(sql, offer, "product-found", cli.execute));

        const freshPrice = normalizeProviderProductReviewPrice(
          record.normalized.price ?? { amount: null, currency: null },
        );

        if (!freshPrice) {
          errorCount += 1;
          console.error(`[${offer.slug}] ERREUR : prix indisponible dans la réponse AliExpress.`);
          continue;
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
          if (cli.execute) {
            await markOfferObserved(sql, offer);
          }
          continue;
        }

        let affiliateUrl = offer.affiliateUrl;
        const freshProductUrl =
          normalizeProviderProductHttpUrl(record.normalized.productUrl) ?? offer.productUrl;

        if (freshProductUrl) {
          await sleep(RATE_LIMIT_DELAY_MS);

          try {
            const links = await withAliExpressCallLimitRetry(
              () =>
                client.generateAffiliateLinks({
                  sourceUrls: [freshProductUrl],
                  shipToCountry: market,
                }),
              { onPause: logPause(offer.slug) },
            );

            if (links[0]) {
              affiliateUrl = links[0].affiliateUrl;
            }
          } catch (linkError) {
            console.error(
              `[${offer.slug}] AVERTISSEMENT : régénération du lien affilié impossible (${
                linkError instanceof AliExpressError ? linkError.message : "erreur inconnue"
              }), lien conservé.`,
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
        updatedCount += 1;

        if (cli.execute && offer.kind === "component") {
          await sql`
            update public.component_market_offers
            set
              price_amount = ${freshPrice.amount},
              price_currency = ${freshPrice.currency},
              affiliate_url = ${affiliateUrl},
              current_observed_at = now()
            where id = ${offer.id}
          `;
        } else if (cli.execute) {
          await sql`
            update public.component_bundle_market_offers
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
          const fallback = decideListingOfferMissingDetail({
            read: skuRead,
            item: offer.item,
            packUnitCount: offer.packUnitCount,
            expectedCurrency: getMarketCurrencyCode(market),
          });

          if (fallback.outcome === "product-found") {
            // Still served: alive, its streak back to 0. Its price and date
            // move only when the item's own variant was read.
            countChange(await recordRefreshOutcome(sql, offer, "product-found", cli.execute));
            const price = fallback.price;
            const changed = price !== null && (price.amount !== offer.priceAmount || price.currency !== offer.priceCurrency);
            console.info(
              `[${offer.slug}] détail produit sans produit, ${fallback.note}` +
                (price ? ` : ${formatPrice(offer.priceAmount, offer.priceCurrency)}${changed ? ` -> ${formatPrice(price.amount, price.currency)}` : " (inchangé)"}` : ""),
            );
            if (changed) updatedCount += 1;
            if (price && cli.execute) {
              const table = offer.kind === "component" ? sql`public.component_market_offers` : sql`public.component_bundle_market_offers`;
              await sql`
                update ${table}
                set price_amount = ${price.amount}, price_currency = ${price.currency}, current_observed_at = now()
                where id = ${offer.id}
              `;
            }
            continue;
          }

          if (fallback.outcome === "product-missing") {
            countChange(await recordRefreshOutcome(sql, offer, "product-missing", cli.execute));
          } else {
            console.info(`[${offer.slug}] ${fallback.note} : absence non comptée`);
          }
        }

        errorCount += 1;
        console.error(
          `[${offer.slug}] ERREUR : ${
            error instanceof AliExpressError ? error.message : "erreur inconnue"
          }`,
        );
      }
    }

    // One SKU call per listing serves every variant offer on it.
    const byListing = new Map<string, OfferRow[]>();
    for (const offer of variantOffers) {
      const key = `${offer.externalProductId}|${offer.countryCode}`;
      byListing.set(key, [...(byListing.get(key) ?? []), offer]);
    }
    for (const group of byListing.values()) {
      const first = group[0]!;
      const market = parseMarketCountryCode(first.countryCode);
      if (!market) {
        errorCount += group.length;
        console.error(`[${first.slug}] ERREUR : marché ${first.countryCode} invalide.`);
        continue;
      }
      if (checkedCount > 0) await sleep(RATE_LIMIT_DELAY_MS);
      checkedCount += group.length;
      const read = await readListingSkus(client, first.externalProductId, market, first.slug);
      for (const offer of group) {
        if (!offer.skuId || !offer.providerVariantId) {
          errorCount += 1;
          console.error(`[${offer.slug}] ERREUR : offre de variante sans variante enregistrée.`);
          continue;
        }
        const decision = decideVariantOfferRefresh({ skuId: offer.skuId, read, expectedCurrency: getMarketCurrencyCode(market) });
        if (decision.outcome === "product-missing") console.info(`[${offer.slug}] ${decision.note}`);
        countChange(await recordRefreshOutcome(sql, offer, decision.outcome, cli.execute));
        if (decision.outcome !== "product-found") {
          if (decision.outcome === "inconclusive") {
            errorCount += 1;
            console.error(`[${offer.slug}] ERREUR : ${decision.note} (offre de variante non relue).`);
          }
          continue;
        }
        if (!decision.price) {
          errorCount += 1;
          console.error(`[${offer.slug}] ERREUR : ${decision.note}.`);
          continue;
        }
        // The variant link (link.generate on ?sku_id=) does not depend on the
        // price: generated only when the offer has none.
        let affiliateUrl = offer.affiliateUrl;
        if (!affiliateUrl) {
          await sleep(RATE_LIMIT_DELAY_MS);
          try {
            const links = await withAliExpressCallLimitRetry(
              () => client.generateAffiliateLinks({ sourceUrls: [variantSourceUrl(offer.externalProductId, offer.skuId!)], shipToCountry: market }),
              { onPause: logPause(offer.slug) },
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
        if (changed) updatedCount += 1;
        if (!cli.execute) continue;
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
  } finally {
    await sql.end({ timeout: 5 });
  }

  console.info("");
  console.info("=== Résumé ===");
  console.info(`Offres vérifiées : ${checkedCount}`);
  console.info(
    `Offres ${cli.execute ? "mises à jour" : "qui seraient mises à jour"} : ${updatedCount}`,
  );
  console.info(`Erreurs : ${errorCount}`);
  console.info(
    `Offres ${cli.execute ? "passées" : "qui passeraient"} indisponibles : ${becameUnavailableCount}`,
  );
  console.info(
    `Offres ${cli.execute ? "redevenues" : "qui redeviendraient"} proposables : ${revivedCount}`,
  );
  console.info(
    `Offres d'annonce à une seule variante ${cli.execute ? "passées" : "qui passeraient"} au niveau de la variante : ${convertedCount}`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Rafraîchissement impossible.");
  process.exitCode = 1;
});
