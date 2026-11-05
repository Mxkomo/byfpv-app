import { z } from "zod";
import {
  ALIEXPRESS_MISSING_PRODUCT_MESSAGE,
  createAliExpressError,
} from "./aliexpress-errors";

export type AliExpressMoney = {
  amount: string | null;
  currency: string | null;
};

export type AliExpressProductSummary = {
  externalId: string;
  title: string | null;
  imageUrl: string | null;
  productUrl: string | null;
  price: AliExpressMoney | null;
};

export type AliExpressProductDetail = AliExpressProductSummary & {
  description: string | null;
};

export type AliExpressAffiliateLink = {
  sourceUrl: string;
  affiliateUrl: string;
};

export type AliExpressProductRecord = {
  rawProduct: Record<string, unknown>;
  normalized: AliExpressProductSummary;
};

const optionalString = z.string().optional();
const optionalStringOrNumber = z.union([z.string(), z.number()]).optional();
const productIdSchema = z.union([z.string(), z.number()]);
const ALIEXPRESS_PRODUCT_QUERY_RESPONSE_KEY =
  "aliexpress_affiliate_product_query_response";
const ALIEXPRESS_HOT_PRODUCT_QUERY_RESPONSE_KEY =
  "aliexpress_affiliate_hotproduct_query_response";
const ALIEXPRESS_PRODUCT_DETAIL_RESPONSE_KEY =
  "aliexpress_affiliate_productdetail_get_response";
const ALIEXPRESS_AFFILIATE_LINK_RESPONSE_KEY =
  "aliexpress_affiliate_link_generate_response";

const AliExpressRemoteProductSchema = z
  .object({
    product_id: productIdSchema.optional(),
    product_title: optionalString,
    product_main_image_url: optionalString,
    product_detail_url: optionalString,
    target_sale_price: optionalString,
    target_sale_price_currency: optionalString,
    target_original_price: optionalString,
    target_original_price_currency: optionalString,
    sale_price: optionalString,
    sale_price_currency: optionalString,
    original_price: optionalString,
    original_price_currency: optionalString,
    commission_rate: optionalString,
    promotion_link: optionalString,
    first_level_category_id: optionalStringOrNumber,
    first_level_category_name: optionalString,
    second_level_category_id: optionalStringOrNumber,
    second_level_category_name: optionalString,
    sku_id: optionalStringOrNumber,
    shop_id: optionalStringOrNumber,
    discount: optionalString,
    platform_product_type: optionalString,
    shop_url: optionalString,
    product_video_url: optionalString,
  })
  .catchall(z.unknown());

const AliExpressProductContainerSchema = z.union([
  z.array(AliExpressRemoteProductSchema),
  z
    .object({
      product: z.array(AliExpressRemoteProductSchema).optional(),
    })
    .catchall(z.unknown()),
]);

const AliExpressProductsEnvelopeSchema = z
  .object({
    code: optionalStringOrNumber,
    request_id: optionalString,
    _trace_id_: optionalString,
    resp_result: z
      .object({
        result: z
          .object({
            current_record_count: optionalStringOrNumber,
            total_record_count: optionalStringOrNumber,
            total_page_no: optionalStringOrNumber,
            current_page_no: optionalStringOrNumber,
            products: AliExpressProductContainerSchema.optional(),
          })
          .catchall(z.unknown()),
        resp_code: optionalStringOrNumber,
        resp_msg: optionalString,
      })
      .catchall(z.unknown()),
  })
  .catchall(z.unknown());

const AliExpressProductQueryMinimalEnvelopeSchema = z
  .object({
    code: optionalStringOrNumber,
    request_id: optionalString,
    _trace_id_: optionalString,
    resp_result: z
      .object({
        resp_code: optionalStringOrNumber,
        resp_msg: optionalString,
        msg: optionalString,
      })
      .catchall(z.unknown())
      .optional(),
  })
  .catchall(z.unknown());

const AliExpressTopLevelErrorResponseSchema = z
  .object({
    error_response: z
      .object({
        type: optionalString,
        code: z.union([z.string(), z.number()]),
        sub_code: optionalStringOrNumber,
        msg: optionalString,
        request_id: optionalString,
        _trace_id_: optionalStringOrNumber,
      })
      .catchall(z.unknown()),
  })
  .catchall(z.unknown());

const AliExpressRemotePromotionLinkSchema = z
  .object({
    promotion_link: optionalString,
    message: optionalString,
    source_value: optionalString,
  })
  .catchall(z.unknown());

const AliExpressPromotionLinkContainerSchema = z.union([
  z.array(AliExpressRemotePromotionLinkSchema),
  z
    .object({
      promotion_link: z.array(AliExpressRemotePromotionLinkSchema).optional(),
    })
    .catchall(z.unknown()),
]);

const AliExpressLinkEnvelopeSchema = z
  .object({
    code: optionalStringOrNumber,
    request_id: optionalString,
    _trace_id_: optionalStringOrNumber,
    resp_result: z
      .object({
        result: z
          .object({
            total_result_count: optionalStringOrNumber,
            promotion_links: AliExpressPromotionLinkContainerSchema.optional(),
            tracking_id: optionalString,
          })
          .catchall(z.unknown()),
        resp_code: optionalStringOrNumber,
        resp_msg: optionalString,
      })
      .catchall(z.unknown()),
  })
  .catchall(z.unknown());

function normalizeOptionalString(value: string | undefined): string | null {
  return value && value.trim() !== "" ? value : null;
}

function normalizeStringOrNumber(value: string | number | undefined): string | null {
  if (value === undefined) {
    return null;
  }

  return normalizeOptionalString(String(value));
}

function normalizeHttpUrl(value: string | undefined): string | null {
  const normalized = normalizeOptionalString(value);

  if (!normalized) {
    return null;
  }

  try {
    const url = new URL(normalized);

    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

// The hot products search answers with the same envelope under its own key.
function unwrapAliExpressProductQueryResponse(response: unknown): unknown {
  if (response && typeof response === "object" && !Array.isArray(response)) {
    for (const key of [ALIEXPRESS_PRODUCT_QUERY_RESPONSE_KEY, ALIEXPRESS_HOT_PRODUCT_QUERY_RESPONSE_KEY]) {
      if (key in response) return (response as Record<string, unknown>)[key];
    }
  }

  return response;
}

function unwrapAliExpressProductDetailResponse(response: unknown): unknown {
  if (
    response &&
    typeof response === "object" &&
    !Array.isArray(response) &&
    ALIEXPRESS_PRODUCT_DETAIL_RESPONSE_KEY in response
  ) {
    return (response as Record<string, unknown>)[
      ALIEXPRESS_PRODUCT_DETAIL_RESPONSE_KEY
    ];
  }

  return response;
}

function unwrapAliExpressAffiliateLinkResponse(response: unknown): unknown {
  if (
    response &&
    typeof response === "object" &&
    !Array.isArray(response) &&
    ALIEXPRESS_AFFILIATE_LINK_RESPONSE_KEY in response
  ) {
    return (response as Record<string, unknown>)[
      ALIEXPRESS_AFFILIATE_LINK_RESPONSE_KEY
    ];
  }

  return response;
}

function hasTopLevelAliExpressErrorResponse(response: unknown): boolean {
  return (
    response !== null &&
    typeof response === "object" &&
    !Array.isArray(response) &&
    "error_response" in response
  );
}

export function throwIfAliExpressTopLevelErrorResponse(
  response: unknown,
  operation: string,
) {
  if (!hasTopLevelAliExpressErrorResponse(response)) {
    return;
  }

  const parsed = AliExpressTopLevelErrorResponseSchema.safeParse(response);

  if (!parsed.success) {
    throw createAliExpressError({
      category: "invalid-response",
      operation,
      message: "Enveloppe AliExpress invalide.",
    });
  }

  throw createAliExpressError({
    category: "remote-api",
    operation,
    remoteCode: String(parsed.data.error_response.code),
    remoteSubCode: normalizeStringOrNumber(parsed.data.error_response.sub_code) ?? undefined,
    remoteMessage: normalizeOptionalString(parsed.data.error_response.msg) ?? undefined,
    requestId: parsed.data.error_response.request_id,
    message: "Erreur API AliExpress distante.",
  });
}

function normalizeProductContainer(
  products: z.infer<typeof AliExpressProductContainerSchema> | undefined,
) {
  if (!products) {
    return [];
  }

  return Array.isArray(products) ? products : products.product ?? [];
}

function normalizeAliExpressPromotionLinkContainer(
  promotionLinks: z.infer<typeof AliExpressPromotionLinkContainerSchema> | undefined,
) {
  if (!promotionLinks) {
    return [];
  }

  return Array.isArray(promotionLinks)
    ? promotionLinks
    : promotionLinks.promotion_link ?? [];
}

// AliExpress encode une recherche à zéro résultat comme une "erreur"
// resp_code=405 (resp_msg="The result is empty") plutôt que comme un succès
// avec une liste de produits vide. Ce n'est pas un échec d'authentification,
// de signature ou de quota : il faut le traiter comme un résultat vide.
const ALIEXPRESS_EMPTY_PRODUCT_QUERY_RESP_CODE = "405";

function assertProductQuerySuccessfulEnvelope(
  response: unknown,
  operation: string,
): { empty: boolean } {
  const parsed = AliExpressProductQueryMinimalEnvelopeSchema.safeParse(response);

  if (!parsed.success) {
    throw createAliExpressError({
      category: "invalid-response",
      operation,
      message: "Enveloppe AliExpress invalide.",
    });
  }

  const code = normalizeStringOrNumber(parsed.data.code);
  const respCode = normalizeStringOrNumber(parsed.data.resp_result?.resp_code);

  if (respCode === ALIEXPRESS_EMPTY_PRODUCT_QUERY_RESP_CODE) {
    return { empty: true };
  }

  if (
    (code !== null && code !== "0") ||
    (respCode !== null && respCode !== "200")
  ) {
    throw createAliExpressError({
      category: "remote-api",
      operation,
      remoteCode: respCode ?? code ?? undefined,
      remoteMessage:
        normalizeOptionalString(parsed.data.resp_result?.resp_msg) ?? undefined,
      requestId: parsed.data.request_id,
      message: "Erreur API AliExpress distante.",
    });
  }

  return { empty: false };
}

function assertAffiliateLinkSuccessfulEnvelope(response: unknown, operation: string) {
  const parsed = AliExpressProductQueryMinimalEnvelopeSchema.safeParse(response);

  if (!parsed.success) {
    throw createAliExpressError({
      category: "invalid-response",
      operation,
      message: "Enveloppe AliExpress invalide.",
    });
  }

  const code = normalizeStringOrNumber(parsed.data.code);
  const respCode = normalizeStringOrNumber(parsed.data.resp_result?.resp_code);

  if (
    (code !== null && code !== "0") ||
    (respCode !== null && respCode !== "200")
  ) {
    throw createAliExpressError({
      category: "remote-api",
      operation,
      remoteCode: respCode ?? code ?? undefined,
      remoteMessage:
        normalizeOptionalString(parsed.data.resp_result?.resp_msg) ?? undefined,
      requestId: parsed.data.request_id,
      message: "Erreur API AliExpress distante.",
    });
  }
}

function selectPrice(product: z.infer<typeof AliExpressRemoteProductSchema>) {
  if (product.target_sale_price) {
    return {
      amount: product.target_sale_price,
      currency: normalizeOptionalString(product.target_sale_price_currency),
    };
  }

  if (product.sale_price) {
    return {
      amount: product.sale_price,
      currency: normalizeOptionalString(product.sale_price_currency),
    };
  }

  if (product.original_price) {
    return {
      amount: product.original_price,
      currency: normalizeOptionalString(product.original_price_currency),
    };
  }

  return null;
}

function normalizeProductSummary(
  product: z.infer<typeof AliExpressRemoteProductSchema>,
  operation: string,
): AliExpressProductSummary {
  const externalId = normalizeStringOrNumber(product.product_id);

  if (!externalId) {
    throw createAliExpressError({
      category: "invalid-response",
      operation,
      message: "Produit AliExpress sans identifiant.",
    });
  }

  return {
    externalId,
    title: normalizeOptionalString(product.product_title),
    imageUrl: normalizeHttpUrl(product.product_main_image_url),
    productUrl: normalizeHttpUrl(product.product_detail_url),
    price: selectPrice(product),
  };
}

function parseAliExpressUnwrappedProductEnvelope(
  response: unknown,
  operation: string,
): AliExpressProductRecord[] {
  const { empty } = assertProductQuerySuccessfulEnvelope(response, operation);

  if (empty) {
    return [];
  }

  const parsed = AliExpressProductsEnvelopeSchema.safeParse(response);

  if (!parsed.success) {
    throw createAliExpressError({
      category: "invalid-response",
      operation,
      message: "Réponse AliExpress produit invalide.",
    });
  }

  return normalizeProductContainer(parsed.data.resp_result.result.products).map(
    (product) => ({
      rawProduct: { ...(product as Record<string, unknown>) },
      normalized: normalizeProductSummary(product, operation),
    }),
  );
}

export function parseAliExpressProductSummaries(
  response: unknown,
  operation: string,
): AliExpressProductSummary[] {
  throwIfAliExpressTopLevelErrorResponse(response, operation);

  const productQueryResponse = unwrapAliExpressProductQueryResponse(response);

  return parseAliExpressUnwrappedProductEnvelope(productQueryResponse, operation).map(
    (record) => record.normalized,
  );
}

export function parseAliExpressProductRecords(
  response: unknown,
  operation: string,
): AliExpressProductRecord[] {
  throwIfAliExpressTopLevelErrorResponse(response, operation);

  const productQueryResponse = unwrapAliExpressProductQueryResponse(response);

  return parseAliExpressUnwrappedProductEnvelope(productQueryResponse, operation);
}

export function parseAliExpressProductDetailRecord(
  response: unknown,
  operation: string,
): AliExpressProductRecord {
  throwIfAliExpressTopLevelErrorResponse(response, operation);

  const productDetailResponse = unwrapAliExpressProductDetailResponse(response);
  const records = parseAliExpressUnwrappedProductEnvelope(
    productDetailResponse,
    operation,
  );
  const firstRecord = records[0];

  if (!firstRecord) {
    throw createAliExpressError({
      category: "invalid-response",
      operation,
      message: ALIEXPRESS_MISSING_PRODUCT_MESSAGE,
    });
  }

  return firstRecord;
}

export function parseAliExpressProductDetail(
  response: unknown,
  operation: string,
): AliExpressProductDetail {
  const record = parseAliExpressProductDetailRecord(response, operation);

  return {
    ...record.normalized,
    description: null,
  };
}

export function parseAliExpressAffiliateLinks(
  response: unknown,
  operation: string,
): AliExpressAffiliateLink[] {
  throwIfAliExpressTopLevelErrorResponse(response, operation);

  const affiliateLinkResponse = unwrapAliExpressAffiliateLinkResponse(response);

  assertAffiliateLinkSuccessfulEnvelope(affiliateLinkResponse, operation);

  const parsed = AliExpressLinkEnvelopeSchema.safeParse(affiliateLinkResponse);

  if (!parsed.success) {
    throw createAliExpressError({
      category: "invalid-response",
      operation,
      message: "Réponse AliExpress lien affilié invalide.",
    });
  }

  return normalizeAliExpressPromotionLinkContainer(
    parsed.data.resp_result.result.promotion_links,
  ).map((link) => {
    const sourceUrl = normalizeHttpUrl(link.source_value);
    const affiliateUrl = normalizeHttpUrl(link.promotion_link);

    if (!sourceUrl || !affiliateUrl) {
      throw createAliExpressError({
        category: "invalid-response",
        operation,
        message: "Lien affilié AliExpress incomplet.",
      });
    }

    return {
      sourceUrl,
      affiliateUrl,
    };
  });
}
