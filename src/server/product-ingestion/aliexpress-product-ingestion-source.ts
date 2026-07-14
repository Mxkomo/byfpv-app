import type { SearchAliExpressProductsInput } from "../aliexpress/aliexpress-client";
import type {
  AliExpressAffiliateLink,
  AliExpressProductRecord,
  AliExpressProductSummary,
} from "../aliexpress/aliexpress-schemas";
import { ProductIngestionError } from "./product-ingestion-errors";
import {
  hashProviderPayload,
  sanitizeProviderPayload,
} from "./provider-payload";
import type {
  NormalizedProviderProduct,
  ProductIngestionInput,
  ProductIngestionSource,
  ProviderIngestionRecord,
} from "./product-ingestion-types";

type AliExpressIngestionClient = {
  searchProductRecords(
    input: SearchAliExpressProductsInput,
  ): Promise<AliExpressProductRecord[]>;
  generateAffiliateLinks(input: {
    sourceUrls: string[];
    shipToCountry?: string;
  }): Promise<AliExpressAffiliateLink[]>;
};

type ProductIngestionClock = {
  now(): Date;
};

function validateIngestionInput(input: ProductIngestionInput) {
  const keywords = input.keywords.trim();

  if (!keywords) {
    throw new ProductIngestionError("invalid-input", "Requête d’ingestion invalide.");
  }

  if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 50) {
    throw new ProductIngestionError("invalid-input", "Limite d’ingestion invalide.");
  }

  return {
    ...input,
    keywords,
  };
}

function isHttpUrl(value: string | null): value is string {
  if (!value) {
    return false;
  }

  try {
    const url = new URL(value);

    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeProduct(
  product: AliExpressProductSummary,
  affiliateUrl: string | null,
): NormalizedProviderProduct {
  return {
    provider: "aliexpress",
    externalProductId: product.externalId,
    title: product.title,
    imageUrl: product.imageUrl,
    productUrl: product.productUrl,
    affiliateUrl,
    priceAmount: product.price?.amount ?? null,
    priceCurrency: product.price?.currency ?? null,
  };
}

export function deduplicateIngestionRecordsByExternalProductId(
  records: ProviderIngestionRecord[],
) {
  const seen = new Set<string>();
  const uniqueRecords: ProviderIngestionRecord[] = [];

  for (const record of records) {
    const key = `${record.normalized.provider}:${record.normalized.externalProductId}`;

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    uniqueRecords.push(record);
  }

  return uniqueRecords;
}

export function createAliExpressProductIngestionSource({
  client,
  clock = { now: () => new Date() },
}: {
  client: AliExpressIngestionClient;
  clock?: ProductIngestionClock;
}): ProductIngestionSource {
  return {
    async fetch(input) {
      const parsed = validateIngestionInput(input);
      const products = await client.searchProductRecords({
        keywords: parsed.keywords,
        page: 1,
        pageSize: parsed.limit,
        targetCurrency: parsed.targetCurrency,
        targetLanguage: parsed.targetLanguage,
        shipToCountry: parsed.shipToCountry,
      });
      const uniqueProducts = new Map<string, AliExpressProductRecord>();

      for (const product of products) {
        if (!uniqueProducts.has(product.normalized.externalId)) {
          uniqueProducts.set(product.normalized.externalId, product);
        }
      }

      const sourceUrls = Array.from(
        new Set(
          Array.from(uniqueProducts.values())
            .map((product) => product.normalized.productUrl)
            .filter(isHttpUrl),
        ),
      );
      const affiliateLinksBySourceUrl = new Map<string, string>();

      if (sourceUrls.length > 0) {
        const affiliateLinks = await client.generateAffiliateLinks({
          sourceUrls,
          shipToCountry: parsed.shipToCountry,
        });

        for (const link of affiliateLinks) {
          affiliateLinksBySourceUrl.set(link.sourceUrl, link.affiliateUrl);
        }
      }

      const fetchedAt = clock.now();
      let missingAffiliateLinkCount = 0;
      const records = Array.from(uniqueProducts.values()).map((product) => {
        const productUrl = product.normalized.productUrl;
        const affiliateUrl = isHttpUrl(productUrl)
          ? affiliateLinksBySourceUrl.get(productUrl) ?? null
          : null;

        if (isHttpUrl(productUrl) && !affiliateUrl) {
          missingAffiliateLinkCount += 1;
        }

        const rawPayload = sanitizeProviderPayload(product.rawProduct);

        return {
          snapshot: {
            provider: "aliexpress" as const,
            externalProductId: product.normalized.externalId,
            rawPayload,
            payloadHash: hashProviderPayload(rawPayload),
            fetchedAt,
          },
          normalized: normalizeProduct(product.normalized, affiliateUrl),
        };
      });

      return {
        fetchedCount: products.length,
        records,
        missingAffiliateLinkCount,
      };
    },
  };
}
