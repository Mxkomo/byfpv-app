import type { GetAliExpressProductDetailInput } from "../aliexpress/aliexpress-client";
import type { AliExpressAffiliateLink, AliExpressProductRecord } from "../aliexpress/aliexpress-schemas";
import { isRecoverableAliExpressAffiliateLinkError } from "./aliexpress-product-ingestion-source";
import { ProductIngestionError } from "./product-ingestion-errors";
import { hashProviderPayload, sanitizeProviderPayload } from "./provider-payload";
import type { ProductIngestionSource } from "./product-ingestion-types";

type AliExpressIdIngestionClient = {
  getProductDetailRecord(
    input: GetAliExpressProductDetailInput,
  ): Promise<AliExpressProductRecord>;
  generateAffiliateLinks(input: {
    sourceUrls: string[];
    shipToCountry?: string;
  }): Promise<AliExpressAffiliateLink[]>;
};

type ProductIngestionClock = {
  now(): Date;
};

function isHttpUrl(value: string | null): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Fetches exactly one AliExpress product by its known external_product_id,
 * bypassing keyword search entirely. AliExpress's affiliate search endpoint
 * does not return stable, deterministic results for a given query — the
 * same query can surface a different set of listings (or omit a specific
 * one) between calls. When the exact provider product is already known
 * (re-import after a local reset, historical context from a prior
 * publication), this avoids both missing the target product and creating
 * unrelated pending review rows as a side effect of broad keyword search.
 */
export function createAliExpressProductIdIngestionSource({
  client,
  productId,
  clock = { now: () => new Date() },
}: {
  client: AliExpressIdIngestionClient;
  productId: string;
  clock?: ProductIngestionClock;
}): ProductIngestionSource {
  const trimmedProductId = productId.trim();

  if (!trimmedProductId) {
    throw new ProductIngestionError("invalid-input", "Identifiant produit requis.");
  }

  return {
    async fetch(input) {
      const record = await client.getProductDetailRecord({
        productId: trimmedProductId,
        targetCurrency: input.targetCurrency,
        targetLanguage: input.targetLanguage,
        shipToCountry: input.shipToCountry,
      });

      const productUrl = record.normalized.productUrl;
      let affiliateUrl: string | null = null;
      let missingAffiliateLinkCount = 0;

      if (isHttpUrl(productUrl)) {
        try {
          const affiliateLinks = await client.generateAffiliateLinks({
            sourceUrls: [productUrl],
            shipToCountry: input.shipToCountry,
          });
          affiliateUrl = affiliateLinks[0]?.affiliateUrl ?? null;
        } catch (error) {
          if (!isRecoverableAliExpressAffiliateLinkError(error)) throw error;
        }

        if (!affiliateUrl) missingAffiliateLinkCount = 1;
      }

      const fetchedAt = clock.now();
      const rawPayload = sanitizeProviderPayload(record.rawProduct);

      return {
        fetchedCount: 1,
        records: [
          {
            snapshot: {
              provider: "aliexpress" as const,
              externalProductId: record.normalized.externalId,
              rawPayload,
              payloadHash: hashProviderPayload(rawPayload),
              fetchedAt,
            },
            normalized: {
              provider: "aliexpress" as const,
              externalProductId: record.normalized.externalId,
              title: record.normalized.title,
              imageUrl: record.normalized.imageUrl,
              productUrl: record.normalized.productUrl,
              affiliateUrl,
              priceAmount: record.normalized.price?.amount ?? null,
              priceCurrency: record.normalized.price?.currency ?? null,
            },
          },
        ],
        missingAffiliateLinkCount,
      };
    },
  };
}
