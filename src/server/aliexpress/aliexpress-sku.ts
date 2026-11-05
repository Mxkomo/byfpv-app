// SKU Dimension API (aliexpress.affiliate.product.sku.detail.get): every
// variant of ONE listing, for one ship-to country and currency. Verified
// live on 2026-11-05 (docs/aliexpress-sku-api-test-2026-11-05.md):
//   - ship_to_country and target_currency are mandatory, target_language
//     stays EN (FR translates the property NAMES: "Color" → "Couleur");
//   - one product per call; sku_ids filters, an unknown id is dropped
//     silently, none sold → error 15 / 405 (isAliExpressMissingSkuError);
//   - per variant: TTC price, struck price, tax rate, seller-written
//     properties, image. No stock, no shipping: a variant no longer sold is
//     simply absent;
//   - the variant's own "link" is not tied to our tracking id: affiliate
//     links come from link.generate on variantSourceUrl().

import { z } from "zod";
import { createAliExpressError } from "./aliexpress-errors";
import { ALIEXPRESS_OPERATIONS } from "./aliexpress-operations";
import { throwIfAliExpressTopLevelErrorResponse } from "./aliexpress-schemas";

export type AliExpressSkuVariant = Readonly<{
  /** 17 digits: always text (parseAliExpressJson). */
  skuId: string;
  /** Property name → seller-written value, in the API's order. */
  properties: Readonly<Record<string, string>>;
  /** Every property value, joined: the text the axes are read from. */
  label: string;
  /** Price paid, tax included, in `currency`. */
  salePrice: string | null;
  originalPrice: string | null;
  currency: string | null;
  taxRate: string | null;
  imageUrl: string | null;
}>;

export type AliExpressSkuListing = Readonly<{
  productId: string;
  title: string | null;
  imageUrl: string | null;
  storeName: string | null;
  variants: readonly AliExpressSkuVariant[];
}>;

const text = z.union([z.string(), z.number()]).nullish().transform((value) => (value === null || value === undefined ? null : String(value).trim() || null));

const SkuSchema = z
  .object({
    sku_id: z.union([z.string(), z.number()]).transform(String),
    sku_properties: z.string().nullish(),
    color: z.string().nullish(),
    sale_price_with_tax: text,
    price_with_tax: text,
    currency: text,
    tax_rate: text,
    sku_image_link: text,
  })
  .catchall(z.unknown());

const ResponseSchema = z.object({
  aliexpress_affiliate_product_sku_detail_get_response: z.object({
    result: z
      .object({
        code: z.union([z.string(), z.number()]).nullish(),
        result: z
          .object({
            ae_item_info: z
              .object({ product_id: text, title: text, en_title: text, image_link: text, store_name: text })
              .catchall(z.unknown())
              .nullish(),
            ae_item_sku_info: z
              .object({ traffic_sku_info_list: z.array(SkuSchema).nullish() })
              .catchall(z.unknown())
              .nullish(),
          })
          .catchall(z.unknown())
          .nullish(),
      })
      .catchall(z.unknown()),
  }),
});

// '[{"Color":"LHCP SMA 123MM"},{"Voltage/Plug Type":"No plug"}]' → ordered
// pairs; an unreadable string falls back to the (sometimes truncated)
// "color" copy.
function properties(raw: string | null | undefined, color: string | null | undefined): Record<string, string> {
  try {
    const parsed = JSON.parse(raw ?? "") as unknown;
    if (Array.isArray(parsed)) {
      const pairs: Record<string, string> = {};
      for (const entry of parsed) {
        if (entry && typeof entry === "object") {
          for (const [name, value] of Object.entries(entry)) if (typeof value === "string" && value.trim()) pairs[name] = value.trim();
        }
      }
      if (Object.keys(pairs).length) return pairs;
    }
  } catch {
    // fall through
  }
  return color?.trim() ? { Color: color.trim() } : {};
}

// "No plug" (an empty "Voltage/Plug Type" axis many FPV sellers fill) says
// nothing about the variant.
const EMPTY_VALUES = /^(?:no plug|none|default|as picture shows?|standard)$/i;

export function parseAliExpressProductSkus(response: unknown): AliExpressSkuListing {
  const operation = ALIEXPRESS_OPERATIONS.getProductSkus;
  throwIfAliExpressTopLevelErrorResponse(response, operation);
  const parsed = ResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw createAliExpressError({ category: "invalid-response", operation, message: "Réponse AliExpress SKU invalide." });
  }
  const envelope = parsed.data.aliexpress_affiliate_product_sku_detail_get_response.result;
  const item = envelope.result?.ae_item_info;
  const productId = item?.product_id;
  if (!productId) {
    throw createAliExpressError({
      category: "remote-api",
      operation,
      remoteCode: envelope.code === null || envelope.code === undefined ? undefined : String(envelope.code),
      message: "Réponse AliExpress SKU sans produit.",
    });
  }
  return {
    productId,
    title: item.en_title ?? item.title,
    imageUrl: item.image_link,
    storeName: item.store_name,
    variants: (envelope.result?.ae_item_sku_info?.traffic_sku_info_list ?? []).map((sku) => {
      const pairs = properties(sku.sku_properties, sku.color);
      return {
        skuId: sku.sku_id,
        properties: pairs,
        label: Object.values(pairs)
          .filter((value) => !EMPTY_VALUES.test(value))
          .join(" "),
        salePrice: sku.sale_price_with_tax,
        originalPrice: sku.price_with_tax,
        currency: sku.currency,
        taxRate: sku.tax_rate,
        imageUrl: sku.sku_image_link,
      };
    }),
  };
}

/** The URL link.generate turns into an affiliate link opening this variant
 * (verified: the short link's redirect keeps sku_id). */
export function variantSourceUrl(productId: string, skuId: string) {
  return `https://www.aliexpress.com/item/${productId}.html?sku_id=${skuId}`;
}
