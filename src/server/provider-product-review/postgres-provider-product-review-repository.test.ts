import { describe, expect, it, vi } from "vitest";
import type { Sql } from "postgres";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement, Fragment } from "react";

vi.mock("server-only", () => ({}));

import { createPostgresProviderProductReviewRepository } from "./postgres-provider-product-review-repository";
import { createReviewProductViewModel } from "../../app/review/provider-product-review-ui";
import {
  ProviderProductHistoricalExtractionWarning,
  ProviderProductVariantResolutionSummary,
} from "../../app/review/provider-product-variant-resolution-summary";

function createQueryCapture() {
  const queries: string[] = [];
  const sql = Object.assign(
    vi.fn(async (strings: TemplateStringsArray) => {
      queries.push(strings.join("?").replace(/\s+/g, " ").trim());
      return [];
    }),
    { begin: vi.fn() },
  ) as unknown as Sql;

  return { sql, queries };
}

describe("PostgreSQL provider product Review canonical source", () => {
  it("charge exclusivement l’extraction courante de la source structurée", async () => {
    const capture = createQueryCapture();
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql: capture.sql,
    });

    await repository.getReviewQueue({
      status: null,
      limit: 20,
      specExtractorVersion: "spec-rules-v3",
      marketCountryCode: "FR",
    });

    const sourceQuery = capture.queries.find((query) =>
      query.includes("from private.provider_products product"),
    );

    expect(sourceQuery).toBeDefined();
    expect(sourceQuery).toContain(
      "extraction.id = structured_source.current_extraction_id",
    );
    expect(sourceQuery).toContain(
      "extraction.category = structured_source.category",
    );
    expect(sourceQuery).toContain(
      "extraction.extraction_origin = 'structured-source'",
    );
    expect(sourceQuery).not.toContain(
      "order by spec.extracted_at desc",
    );
    expect(sourceQuery).not.toContain("snapshot.raw_payload as specs");
    expect(sourceQuery).toContain(
      "left join private.provider_product_variant_resolutions variant_resolution",
    );
    expect(sourceQuery).toContain("offer.offer_scope = 'listing'");
    expect(sourceQuery).toContain(
      "offer.provider_variant_id = variant_resolution.resolved_variant_id",
    );
    expect(sourceQuery).toContain(
      "case when offer.offer_scope = 'variant' then 0 else 1 end",
    );
  });

  it("ne charge pas une extraction automatique arbitraire pour une fiche", async () => {
    const capture = createQueryCapture();
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql: capture.sql,
    });

    await expect(
      repository.getReviewProduct({
        providerProductId: "product-1",
        specExtractorVersion: "spec-rules-v3",
        marketCountryCode: "FR",
      }),
    ).resolves.toBeNull();

    expect(capture.queries[0]).toContain(
      "extraction.id = structured_source.current_extraction_id",
    );
    expect(capture.queries[0]).toContain(
      "extraction.extraction_origin = 'structured-source'",
    );
  });

  it("mappe une résolution ambiguë pending jusqu'au rendu Review", async () => {
    const now = new Date("2026-07-31T12:09:21.627Z");
    const productRow = {
      id: "cca741ad-c270-4a95-8a44-cd909f294c81",
      provider: "aliexpress",
      external_product_id: "1005005611180263",
      title: "XING2 2207, 2750KV 4S / 1750KV 6S",
      review_status: "pending",
      reviewed_category: null,
      price_amount: "17.90",
      price_currency: "EUR",
      market_offer_country_code: "FR",
      market_offer_scope: "listing",
      market_offer_availability_status: "unknown",
      market_offer_price_amount: "17.90",
      market_offer_price_currency: "EUR",
      market_offer_product_url: null,
      market_offer_affiliate_url: null,
      market_offer_current_observed_at: now,
      affiliate_url: null,
      product_url: null,
      image_url: null,
      snapshot_product_detail_url: null,
      snapshot_product_main_image_url: null,
      snapshot_product_small_image_urls: null,
      classification_category: "motor",
      classification_confidence: "medium",
      classification_score: 50,
      classification_version: "rules-v2",
      spec_extraction_id: "historical-extraction-2750",
      spec_category: "motor",
      spec_extractor_version: "spec-rules-v3",
      specs: { kv: { value: 2750, confidence: "high", evidence: "2750KV" } },
      extracted_at: now,
      structured_source_category: "motor",
      structured_source_revision: 2,
      structured_source_updated_at: now,
      variant_resolution_status: "ambiguous",
      variant_detected_candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolved_variant_id: null,
      resolved_candidate: null,
      publication_status: null,
      public_component_id: null,
      public_bundle_id: null,
      created_at: now,
      updated_at: now,
    };
    const sql = Object.assign(
      vi.fn(async (strings: TemplateStringsArray) => {
        const query = strings.join(" ");
        return query.includes("from private.provider_products product")
          ? [productRow]
          : [];
      }),
      { begin: vi.fn() },
    ) as unknown as Sql;
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

    const product = await repository.getReviewProduct({
      providerProductId: productRow.id,
      specExtractorVersion: "spec-rules-v3",
      marketCountryCode: "FR",
    });

    expect(product?.variantResolution).toEqual({
      status: "ambiguous",
      candidates: productRow.variant_detected_candidates,
      resolvedVariantId: null,
      resolvedCandidate: null,
    });
    const viewModel = createReviewProductViewModel(product!, "FR");
    const markup = renderToStaticMarkup(
      createElement(
        Fragment,
        null,
        createElement(ProviderProductVariantResolutionSummary, {
          visible: viewModel.hasMotorVariantResolution,
          statusLabel: viewModel.variantResolutionLabel,
          candidates: viewModel.variantCandidates,
        }),
        createElement(ProviderProductHistoricalExtractionWarning, {
          visible: viewModel.isMotorExtractionHistoricalOnly,
        }),
      ),
    );

    expect(viewModel.isMotorExtractionHistoricalOnly).toBe(true);
    expect(markup).toContain("Variantes fournisseur");
    expect(markup).toContain("Ambiguë");
    expect(markup).toContain("2750KV");
    expect(markup).toContain("4S · 2207");
    expect(markup).toContain("1750KV");
    expect(markup).toContain("6S · 2207");
    expect(markup).toContain(
      "Extraction historique — variante fournisseur non résolue.",
    );
  });
});
