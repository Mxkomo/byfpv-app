import { z } from "zod";
import type { AliExpressConfig } from "./aliexpress-config";
import { createAliExpressError } from "./aliexpress-errors";
import {
  ALIEXPRESS_OPERATIONS,
  ALIEXPRESS_PRODUCT_QUERY_FIELDS,
  type AliExpressOperation,
} from "./aliexpress-operations";
import type { AliExpressClock, AliExpressBusinessParameters } from "./aliexpress-request";
import { buildAliExpressSignedRequest } from "./aliexpress-request";
import {
  parseAliExpressAffiliateLinks,
  parseAliExpressProductDetail,
  parseAliExpressProductRecords,
  parseAliExpressProductSummaries,
  type AliExpressAffiliateLink,
  type AliExpressProductDetail,
  type AliExpressProductRecord,
  type AliExpressProductSummary,
} from "./aliexpress-schemas";
import {
  createAliExpressHttpTransport,
  type AliExpressHttpTransport,
} from "./aliexpress-transport";

export type SearchAliExpressProductsInput = {
  keywords: string;
  page: number;
  pageSize: number;
  targetCurrency?: string;
  targetLanguage?: string;
  shipToCountry?: string;
};

export type GetAliExpressProductDetailInput = {
  productId: string;
  targetCurrency?: string;
  targetLanguage?: string;
  shipToCountry?: string;
};

export type GenerateAliExpressAffiliateLinksInput = {
  sourceUrls: string[];
  shipToCountry?: string;
};

export type AliExpressTransport = {
  request(input: {
    operation: AliExpressOperation;
    parameters: AliExpressBusinessParameters;
    config: AliExpressConfig;
    clock: AliExpressClock;
  }): Promise<unknown>;
};

const OptionalClientStringSchema = z.string().trim().min(1).optional();

const SearchInputSchema = z.object({
  keywords: z.string().trim().min(1),
  page: z.number().int().positive(),
  pageSize: z.number().int().min(1).max(50),
  targetCurrency: OptionalClientStringSchema,
  targetLanguage: OptionalClientStringSchema,
  shipToCountry: OptionalClientStringSchema,
});

const ProductDetailInputSchema = z.object({
  productId: z.string().trim().min(1),
  targetCurrency: OptionalClientStringSchema,
  targetLanguage: OptionalClientStringSchema,
  shipToCountry: OptionalClientStringSchema,
});

const AffiliateLinksInputSchema = z.object({
  sourceUrls: z.array(z.string().trim().min(1)).min(1).max(50),
  shipToCountry: OptionalClientStringSchema,
});

function addOptionalParameter(
  parameters: AliExpressBusinessParameters,
  key: string,
  value: string | undefined,
) {
  if (value) {
    parameters[key] = value;
  }
}

function validateSourceUrl(value: string) {
  try {
    const url = new URL(value);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function createDefaultTransport(httpTransport: AliExpressHttpTransport): AliExpressTransport {
  return {
    async request({ operation, parameters, config, clock }) {
      const request = buildAliExpressSignedRequest({
        config,
        operation,
        parameters,
        clock,
      });

      return httpTransport.postForm({
        operation,
        url: request.url,
        body: request.body,
      });
    },
  };
}

export function createAliExpressClient({
  config,
  transport = createDefaultTransport(createAliExpressHttpTransport()),
  clock = { now: () => Date.now() },
}: {
  config: AliExpressConfig;
  transport?: AliExpressTransport;
  clock?: AliExpressClock;
}) {
  return {
    async searchProducts(
      input: SearchAliExpressProductsInput,
    ): Promise<AliExpressProductSummary[]> {
      const parsed = SearchInputSchema.safeParse(input);

      if (!parsed.success) {
        throw createAliExpressError({
          category: "configuration",
          operation: ALIEXPRESS_OPERATIONS.searchProducts,
          message: "Entrée de recherche AliExpress invalide.",
        });
      }

      const parameters: AliExpressBusinessParameters = {
        keywords: parsed.data.keywords.trim(),
        page_no: String(parsed.data.page),
        page_size: String(parsed.data.pageSize),
        fields: ALIEXPRESS_PRODUCT_QUERY_FIELDS.join(","),
      };

      addOptionalParameter(parameters, "target_currency", parsed.data.targetCurrency);
      addOptionalParameter(parameters, "target_language", parsed.data.targetLanguage);
      addOptionalParameter(parameters, "ship_to_country", parsed.data.shipToCountry);

      const response = await transport.request({
        operation: ALIEXPRESS_OPERATIONS.searchProducts,
        parameters,
        config,
        clock,
      });

      return parseAliExpressProductSummaries(
        response,
        ALIEXPRESS_OPERATIONS.searchProducts,
      );
    },

    async searchProductRecords(
      input: SearchAliExpressProductsInput,
    ): Promise<AliExpressProductRecord[]> {
      const parsed = SearchInputSchema.safeParse(input);

      if (!parsed.success) {
        throw createAliExpressError({
          category: "configuration",
          operation: ALIEXPRESS_OPERATIONS.searchProducts,
          message: "Entrée de recherche AliExpress invalide.",
        });
      }

      const parameters: AliExpressBusinessParameters = {
        keywords: parsed.data.keywords.trim(),
        page_no: String(parsed.data.page),
        page_size: String(parsed.data.pageSize),
        fields: ALIEXPRESS_PRODUCT_QUERY_FIELDS.join(","),
      };

      addOptionalParameter(parameters, "target_currency", parsed.data.targetCurrency);
      addOptionalParameter(parameters, "target_language", parsed.data.targetLanguage);
      addOptionalParameter(parameters, "ship_to_country", parsed.data.shipToCountry);

      const response = await transport.request({
        operation: ALIEXPRESS_OPERATIONS.searchProducts,
        parameters,
        config,
        clock,
      });

      return parseAliExpressProductRecords(
        response,
        ALIEXPRESS_OPERATIONS.searchProducts,
      );
    },

    async getProductDetail(
      input: GetAliExpressProductDetailInput,
    ): Promise<AliExpressProductDetail> {
      const parsed = ProductDetailInputSchema.safeParse(input);

      if (!parsed.success) {
        throw createAliExpressError({
          category: "configuration",
          operation: ALIEXPRESS_OPERATIONS.getProductDetail,
          message: "Entrée de détail AliExpress invalide.",
        });
      }

      const parameters: AliExpressBusinessParameters = {
        product_ids: parsed.data.productId.trim(),
        fields: ALIEXPRESS_PRODUCT_QUERY_FIELDS.join(","),
      };

      addOptionalParameter(parameters, "target_currency", parsed.data.targetCurrency);
      addOptionalParameter(parameters, "target_language", parsed.data.targetLanguage);
      addOptionalParameter(parameters, "country", parsed.data.shipToCountry);

      const response = await transport.request({
        operation: ALIEXPRESS_OPERATIONS.getProductDetail,
        parameters,
        config,
        clock,
      });

      return parseAliExpressProductDetail(
        response,
        ALIEXPRESS_OPERATIONS.getProductDetail,
      );
    },

    async generateAffiliateLinks(
      input: GenerateAliExpressAffiliateLinksInput,
    ): Promise<AliExpressAffiliateLink[]> {
      const parsed = AffiliateLinksInputSchema.safeParse(input);

      if (!parsed.success) {
        throw createAliExpressError({
          category: "configuration",
          operation: ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
          message: "Entrée de lien affilié AliExpress invalide.",
        });
      }

      const sourceUrls = parsed.data.sourceUrls.map(validateSourceUrl);

      if (sourceUrls.some((value) => value === null)) {
        throw createAliExpressError({
          category: "configuration",
          operation: ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
          message: "URL source AliExpress invalide.",
        });
      }

      const parameters: AliExpressBusinessParameters = {
        promotion_link_type: "0",
        source_values: sourceUrls.join(","),
        tracking_id: config.trackingId,
      };

      addOptionalParameter(parameters, "ship_to_country", parsed.data.shipToCountry);

      const response = await transport.request({
        operation: ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
        parameters,
        config,
        clock,
      });

      return parseAliExpressAffiliateLinks(
        response,
        ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
      );
    },
  };
}
