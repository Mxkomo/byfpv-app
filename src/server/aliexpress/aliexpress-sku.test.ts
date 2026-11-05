import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AliExpressConfig } from "./aliexpress-config";
import { createAliExpressClient, type AliExpressTransport } from "./aliexpress-client";
import { isAliExpressCallLimitError, isAliExpressMissingSkuError } from "./aliexpress-errors";
import { parseAliExpressProductSkus, variantSourceUrl } from "./aliexpress-sku";
import { parseAliExpressJson } from "./aliexpress-transport";

// Live answer of 2026-11-05 for the Cherry II listing 1005012267713083,
// trimmed to three variants (one of them an accessory), sku_id left as the
// raw 17-digit JSON numbers the API sends.
const fixtureText = readFileSync(path.join(__dirname, "fixtures/affiliate-product-sku-detail.success.json"), "utf8");

const config: AliExpressConfig = {
  baseUrl: "https://api-sg.aliexpress.com",
  appKey: "app-key-1234",
  appSecret: "test-secret",
  trackingId: "tracking-private",
};

describe("SKU Dimension API", () => {
  it("lit sku_id en texte, sans l'arrondi d'un nombre JavaScript", () => {
    expect(JSON.parse(fixtureText).aliexpress_affiliate_product_sku_detail_get_response.result.result.ae_item_sku_info.traffic_sku_info_list[0].sku_id).not.toBe(
      "12000057943668210",
    );
    const listing = parseAliExpressProductSkus(parseAliExpressJson(fixtureText));
    expect(listing.variants.map((variant) => variant.skuId)).toEqual(["12000057943668210", "12000057943668213", "12000057943668222"]);
  });

  it("donne par variante prix TTC, propriétés, libellé et image", () => {
    const listing = parseAliExpressProductSkus(parseAliExpressJson(fixtureText));
    expect(listing.productId).toBe("1005012267713083");
    expect(listing.variants[2]).toMatchObject({
      properties: { Color: "2 pcs anti-slip" },
      label: "2 pcs anti-slip",
      salePrice: "7.29",
      currency: "EUR",
      taxRate: "0.200000",
    });
    expect(listing.variants[0]!.salePrice).toBe("22.79");
    expect(listing.variants[0]!.imageUrl).toMatch(/^https:\/\/ae-pic-a1\.aliexpress-media\.com\//);
  });

  it("ignore l'axe vide « No plug » dans le libellé", () => {
    const listing = parseAliExpressProductSkus({
      aliexpress_affiliate_product_sku_detail_get_response: {
        result: {
          code: 200,
          result: {
            ae_item_info: { product_id: "1", title: "t" },
            ae_item_sku_info: {
              traffic_sku_info_list: [
                { sku_id: "2", sku_properties: '[{"Color":"RHCP SMA 123mm"},{"Voltage/Plug Type":"No plug"}]', sale_price_with_tax: "8.19", currency: "EUR" },
              ],
            },
          },
        },
      },
    });
    expect(listing.variants[0]).toMatchObject({ label: "RHCP SMA 123mm", properties: { Color: "RHCP SMA 123mm", "Voltage/Plug Type": "No plug" } });
  });

  it("distingue produit ou variante absente (15/405) et limite de débit", () => {
    const fail = (error_response: Record<string, string>) => {
      try {
        parseAliExpressProductSkus({ error_response });
      } catch (error) {
        return error;
      }
      throw new Error("expected an error");
    };
    const missing = fail({ code: "15", type: "ISP", sub_code: "405" });
    expect(isAliExpressMissingSkuError(missing)).toBe(true);
    expect(isAliExpressCallLimitError(missing)).toBe(false);
    const limited = fail({ code: "ApiCallLimit", type: "ISV", msg: "Api access frequency exceeds the limit. this ban will last 1 seconds" });
    expect(isAliExpressCallLimitError(limited)).toBe(true);
    expect(isAliExpressMissingSkuError(limited)).toBe(false);
    expect(isAliExpressMissingSkuError(fail({ code: "15", type: "ISP", sub_code: "407" }))).toBe(false);
  });

  it("envoie product_id, FR, EUR, EN et les sku_ids demandés", async () => {
    const calls: Array<{ operation: string; parameters: Record<string, string> }> = [];
    const transport: AliExpressTransport = {
      async request({ operation, parameters }) {
        calls.push({ operation, parameters });
        return parseAliExpressJson(fixtureText);
      },
    };
    const client = createAliExpressClient({ config, transport, clock: { now: () => 1_700_000_000_000 } });
    const result = await client.getProductSkusForMarket({
      productId: "1005012267713083",
      skuIds: ["12000057943668210"],
      marketContext: { countryCode: "FR" },
    });
    expect(calls[0]).toEqual({
      operation: "aliexpress.affiliate.product.sku.detail.get",
      parameters: {
        product_id: "1005012267713083",
        target_language: "EN",
        ship_to_country: "FR",
        target_currency: "EUR",
        sku_ids: "12000057943668210",
      },
    });
    expect(result.requestedCurrency).toBe("EUR");
    await expect(client.getProductSkusForMarket({ productId: "x", marketContext: { countryCode: "FR" } })).rejects.toThrow();
  });

  it("construit l'URL source d'un lien affilié de variante", () => {
    expect(variantSourceUrl("1005008642092180", "12000046065600385")).toBe(
      "https://www.aliexpress.com/item/1005008642092180.html?sku_id=12000046065600385",
    );
  });
});
