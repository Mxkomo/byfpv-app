export const ALIEXPRESS_OPERATIONS = {
  searchProducts: "aliexpress.affiliate.product.query",
  getProductDetail: "aliexpress.affiliate.productdetail.get",
  generateAffiliateLinks: "aliexpress.affiliate.link.generate",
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
