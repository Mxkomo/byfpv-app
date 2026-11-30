import { describe, expect, it } from "vitest";
import type { VariantOfferProposalRow } from "./postgres-variant-offer-proposals";
import { type ExportedVariantOffer, variantOfferCloudSql, variantOffersCloudStatement } from "./variant-offer-cloud-sql";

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
  decided_at: null,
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

describe("export des offres de variante en une seule instruction (SQL Editor)", () => {
  const cherry: ExportedVariantOffer = {
    proposalId: "00000000-0000-4000-8000-000000000001",
    kind: "component",
    slug: "rushfpv-cherry-2-mmcx",
    category: "video-antenna",
    externalProductId: "1005013210461886",
    skuId: "12000060532125859",
    countryCode: "FR",
    listingTitle: "RUSHFPV Cherry 2 II — l'antenne",
    variantLabel: "RHCP MMCX 85mm",
    variantProperties: { Color: "RHCP MMCX 85mm" },
    priceAmount: "8.19",
    priceCurrency: "EUR",
    affiliateUrl: null,
    packUnitCount: null,
    snapshot: { productId: "1005013210461886", title: "l'antenne" },
    readAt: new Date("2026-11-17T14:00:00Z"),
  };
  // Same listing and variant, another item (Cherry II U.FL beside MMCX).
  const cherryUfl: ExportedVariantOffer = { ...cherry, proposalId: "00000000-0000-4000-8000-000000000003", slug: "rushfpv-cherry-2-ufl" };
  const stack: ExportedVariantOffer = { ...cherry, proposalId: "00000000-0000-4000-8000-000000000004", kind: "bundle", slug: "speedybee-f7-v3-bl32-50a-stack", category: "fc-esc-stack", externalProductId: "1005012308968719", skuId: "1" };

  const sql = variantOffersCloudStatement([cherry, cherryUfl, stack], "variant offers export 2026-11-17");

  it("une seule instruction : ni begin/commit, ni table temporaire, un seul point-virgule final", () => {
    expect(sql).not.toMatch(/\b(begin|commit|create temporary)\b/i);
    expect(sql.trim().endsWith(";")).toBe(true);
    expect(sql.replace(/'(?:[^']|'')*'/g, "''").match(/;/g)).toHaveLength(1);
  });

  it("une ligne par offre, apostrophes doublées, prix et date de la relecture SKU", () => {
    expect(sql.match(/'00000000-0000-4000-8000-00000000000\d'/g)).toHaveLength(3);
    expect(sql).toContain("'RUSHFPV Cherry 2 II — l''antenne'");
    expect(sql).toContain("timestamptz '2026-11-17T14:00:00.000Z'");
  });

  it("annonce et variante dédoublonnées (deux fiches sur la même variante), composants et stacks séparés", () => {
    expect(sql).toContain("select distinct on (external_product_id) external_product_id");
    expect(sql).toContain("select distinct on (external_product_id, sku_id) *");
    expect(sql).toContain("insert into public.component_market_offers");
    expect(sql).toContain("insert into public.component_bundle_market_offers");
    // Two listings for three offers.
    expect(sql).toContain("'variant offers export 2026-11-17', 2, 'succeeded'");
  });

  it("plus de 50 annonces : requested_limit plafonné à 50 (contrainte de la table), les compteurs gardent le vrai nombre", () => {
    const many = Array.from({ length: 118 }, (_, index) => ({ ...cherry, proposalId: String(index), externalProductId: String(1005000000000000 + index) }));
    expect(variantOffersCloudStatement(many, "x")).toContain("'x', 50, 'succeeded'");
    expect(variantOffersCloudStatement(many, "x")).toMatch(/, 118, 118\)\n/);
  });

  it("refuse une liste vide", () => {
    expect(() => variantOffersCloudStatement([], "x")).toThrow();
  });

  it("refuse deux offres pour la même fiche et la même annonce (Lollipop 4 V4 : MMCX-A puis MMCX-S acceptées)", () => {
    expect(() => variantOffersCloudStatement([cherry, { ...cherry, proposalId: "x", skuId: "2" }], "x")).toThrow(/même paire/);
  });
});
