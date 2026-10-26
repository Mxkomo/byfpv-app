import postgres, { type Sql } from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import {
  AliExpressError,
  isAliExpressMissingProductError,
} from "../src/server/aliexpress/aliexpress-errors";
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
};

type CliArgs = {
  execute: boolean;
  allowRemote: boolean;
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

  return { execute, allowRemote };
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
      offer.missing_product_streak
    from public.component_market_offers offer
    join public.components component
      on component.id = offer.public_component_id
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
      offer.missing_product_streak
    from public.component_bundle_market_offers offer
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
  const countChange = (change: RefreshStateChange) => {
    if (change === "became-unavailable") becameUnavailableCount += 1;
    if (change === "revived") revivedCount += 1;
  };

  try {
    const offers = await loadOffers(sql);

    console.info(`Offres à vérifier : ${offers.length}`);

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

      try {
        const record = await client.getProductDetailRecord({
          productId: offer.externalProductId,
          targetCurrency: getMarketCurrencyCode(market),
          shipToCountry: market,
        });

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
            const links = await client.generateAffiliateLinks({
              sourceUrls: [freshProductUrl],
              shipToCountry: market,
            });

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
          countChange(await recordRefreshOutcome(sql, offer, "product-missing", cli.execute));
        }

        errorCount += 1;
        console.error(
          `[${offer.slug}] ERREUR : ${
            error instanceof AliExpressError ? error.message : "erreur inconnue"
          }`,
        );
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
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Rafraîchissement impossible.");
  process.exitCode = 1;
});
