export const ALIEXPRESS_OPERATIONS = {
  searchProducts: "aliexpress.affiliate.product.query",
  // Advanced API: the same search, restricted to AliExpress "hot products".
  searchHotProducts: "aliexpress.affiliate.hotproduct.query",
  getProductDetail: "aliexpress.affiliate.productdetail.get",
  generateAffiliateLinks: "aliexpress.affiliate.link.generate",
  // SKU Dimension API: every variant of one listing, with its own price,
  // properties and image (docs/aliexpress-sku-api-test-2026-11-05.md).
  getProductSkus: "aliexpress.affiliate.product.sku.detail.get",
} as const;

export type AliExpressOperation =
  (typeof ALIEXPRESS_OPERATIONS)[keyof typeof ALIEXPRESS_OPERATIONS];

export const ALIEXPRESS_API_PATH = "/sync";

export const ALIEXPRESS_SIGN_METHOD = "sha256";

export const ALIEXPRESS_PRODUCT_QUERY_FIELDS = [
  "product_id",
  "product_title",
  "product_main_image_url",
  "product_detail_url",
  "target_sale_price",
  "target_sale_price_currency",
  "sale_price",
  "sale_price_currency",
  "original_price",
  "original_price_currency",
  "commission_rate",
  "promotion_link",
] as const;
