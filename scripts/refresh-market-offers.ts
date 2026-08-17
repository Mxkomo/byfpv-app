import postgres, { type Sql } from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { AliExpressError } from "../src/server/aliexpress/aliexpress-errors";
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
  slug: string;
  provider: string;
  externalProductId: string;
  countryCode: string;
  priceAmount: string | null;
  priceCurrency: string | null;
  productUrl: string | null;
  affiliateUrl: string | null;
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
      component.slug,
      offer.provider,
      offer.external_product_id,
      offer.country_code,
      offer.price_amount,
      offer.price_currency,
      offer.product_url,
      offer.affiliate_url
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
  }>;

  const bundleRows = (await sql`
    select
      offer.id,
      bundle.slug,
      offer.provider,
      offer.external_product_id,
      offer.country_code,
      offer.price_amount,
      offer.price_currency,
      offer.product_url,
      offer.affiliate_url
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
  }>;

  const toOffer = (kind: OfferKind) => (row: (typeof componentRows)[number]): OfferRow => ({
    kind,
    id: row.id,
    slug: row.slug,
    provider: row.provider,
    externalProductId: row.external_product_id,
    countryCode: row.country_code,
    priceAmount: row.price_amount,
    priceCurrency: row.price_currency,
    productUrl: row.product_url,
    affiliateUrl: row.affiliate_url,
  });

  return [...componentRows.map(toOffer("component")), ...bundleRows.map(toOffer("bundle"))];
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
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Rafraîchissement impossible.");
  process.exitCode = 1;
});
