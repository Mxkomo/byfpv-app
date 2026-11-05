import { describe, expect, it } from "vitest";
import type { VariantOfferProposalRow } from "./postgres-variant-offer-proposals";
import { variantOfferCloudSql } from "./variant-offer-cloud-sql";

const proposal: VariantOfferProposalRow = {
  id: "00000000-0000-4000-8000-000000000001",
  public_component_id: "00000000-0000-4000-8000-000000000002",
  public_bundle_id: null,
  target_name: "RushFPV Cherry II MMCX",
  target_slug: "rushfpv-cherry-2-mmcx",
  target_category: "video-antenna",
  external_product_id: "1005013210461886",
  sku_id: "12000060532125859",
  country_code: "FR",
  listing_title: "RUSHFPV Cherry 2 II 5.8GHz FPV Antenna — l'antenne",
  variant_label: "RHCP MMCX 85mm",
  variant_properties: { Color: "RHCP MMCX 85mm" },
  variant_image_url: null,
  price_amount: "8.19",
  price_currency: "EUR",
  affiliate_url: "https://s.click.aliexpress.com/e/_x40cd097",
  pack_unit_count: null,
  source: "replacement",
  reason: "test",
  sku_snapshot: { product_id: "1005013210461886" },
  fetched_at: new Date("2026-11-05T15:13:16Z"),
  status: "accepted",
  current_offer_scope: "listing",
  current_offer_price: "8.19",
  current_pack_unit_count: null,
};

describe("SQL cloud d'une offre de variante", () => {
  it("trouve la fiche par slug, crée la variante et convertit l'offre existante", () => {
    const sql = variantOfferCloudSql(proposal);
    expect(sql).toContain("from public.components t, variant\nwhere t.slug = 'rushfpv-cherry-2-mmcx'");
    expect(sql).toContain("'12000060532125859'");
    expect(sql).toContain("'https://www.aliexpress.com/item/1005013210461886.html?sku_id=12000060532125859'");
    expect(sql).toContain("on conflict (public_component_id, external_product_id, country_code) do update\n  set offer_scope = 'variant'");
    expect(sql).toContain("pack_unit_count = coalesce(public.component_market_offers.pack_unit_count, excluded.pack_unit_count)");
    expect(sql).toContain("l''antenne");
  });

  it("une stack passe par les offres de bundle, sans contenu de lot", () => {
    const sql = variantOfferCloudSql({ ...proposal, public_component_id: null, public_bundle_id: "00000000-0000-4000-8000-000000000003", target_slug: "speedybee-f405-v4-bls-55a-stack" });
    expect(sql).toContain("insert into public.component_bundle_market_offers");
    expect(sql).toContain("from public.component_bundles t, variant");
    expect(sql).not.toContain("pack_unit_count");
  });
});
