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
      source_snapshot_id: "snapshot-current",
      spec_extraction_id: "historical-extraction-2750",
      spec_category: "motor",
      spec_extractor_version: "spec-rules-v3",
      spec_extraction_origin: "structured-source",
      specs: { kv: { value: 2750, confidence: "high", evidence: "2750KV" } },
      extracted_at: now,
      automatic_extraction_id: null,
      automatic_extraction_category: null,
      automatic_extractor_version: null,
      automatic_extraction_origin: null,
      automatic_specs: null,
      automatic_extracted_at: null,
      structured_source_category: "motor",
      structured_source_revision: 2,
      structured_source_current_extraction_id: "historical-extraction-2750",
      structured_source_snapshot_id: "snapshot-current",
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
    expect(product?.specExtraction).toMatchObject({
      id: "historical-extraction-2750",
      extractionOrigin: "structured-source",
    });
    expect(product?.structuredSpecSource).toMatchObject({
      currentExtractionId: "historical-extraction-2750",
      sourceSnapshotId: "snapshot-current",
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

function createFrameApprovalSql({
  sourceSnapshotId,
  canonicalCategory = "frame",
  canonicalOrigin = "structured-source",
  canonicalPresent = true,
  title = "Mark5 frame 5 inch wheelbase 225 mm",
  commercialResolutionEventId = null,
  sourceResolutionEventId = null,
}: {
  sourceSnapshotId: string;
  canonicalCategory?: string;
  canonicalOrigin?: "automatic" | "structured-source";
  canonicalPresent?: boolean;
  title?: string;
  commercialResolutionEventId?: string | null;
  sourceResolutionEventId?: string | null;
}) {
  const queries: string[] = [];
  const transaction = vi.fn(
    async (strings: TemplateStringsArray) => {
      const query = strings.join(" ").replace(/\s+/g, " ").trim();
      queries.push(query);

      if (query.includes("from private.provider_products") && query.includes("for update")) {
        return [{
          id: "provider-frame-1",
          title,
          last_snapshot_id: "snapshot-2",
          review_status: "pending",
          reviewed_category: null,
          classification_category: "frame",
          classification_confidence: "high",
          classification_score: 90,
          classification_version: "rules-v3",
        }];
      }
      if (query.includes("from private.provider_product_structured_spec_sources")) {
        return canonicalPresent
          ? [{
              id: "canonical-frame-1",
              extractor_version: "spec-rules-v3",
              source_snapshot_id: sourceSnapshotId,
              extraction_origin: canonicalOrigin,
              category: canonicalCategory,
              frame_configuration_resolution_event_id:
                sourceResolutionEventId,
            }]
          : [];
      }
      if (query.includes("from private.provider_product_frame_configuration_resolutions")) {
        return commercialResolutionEventId
          ? [{
              provider_product_id: "provider-frame-1",
              selected_configuration: "wide-x",
              detected_configurations: ["dc", "wide-x"],
              source_snapshot_id: "snapshot-2",
              analyzer_version: "frame-commercial-config-v1",
              revision: 1,
              created_by: "review-manual-frame-configuration",
              created_at: new Date("2026-08-02T00:00:00Z"),
              updated_at: new Date("2026-08-02T00:00:00Z"),
              event_id: commercialResolutionEventId,
              event_created_at: new Date("2026-08-02T00:00:00Z"),
            }]
          : [];
      }
      if (query.includes("update private.provider_products")) {
        return [{ id: "provider-frame-1" }];
      }
      if (query.includes("insert into private.provider_product_review_events")) {
        return [{ id: "review-event-1" }];
      }

      throw new Error(`Unexpected SQL: ${query}`);
    },
  );
  const sql = Object.assign(vi.fn(), {
    begin: async <T>(operation: (current: typeof transaction) => Promise<T>) =>
      operation(transaction),
  }) as unknown as Sql;

  return { sql, queries };
}

describe("PostgreSQL Frame approval freshness", () => {
  it("allows a fresh structured-source extraction", async () => {
    const { sql } = createFrameApprovalSql({ sourceSnapshotId: "snapshot-2" });
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

    await expect(
      repository.changeReviewStatus({
        providerProductId: "provider-frame-1",
        nextStatus: "approved",
        reviewedCategoryChange: { mode: "replace", value: "frame" },
        note: null,
        changedAt: new Date("2026-08-01T00:00:00Z"),
        specExtractorVersion: "spec-rules-v3",
      }),
    ).resolves.toMatchObject({ changed: true, currentStatus: "approved" });
  });

  it.each([
    ["obsolete snapshot", { sourceSnapshotId: "snapshot-1" }],
    ["missing extraction", { sourceSnapshotId: "snapshot-2", canonicalPresent: false }],
    ["wrong category", { sourceSnapshotId: "snapshot-2", canonicalCategory: "motor" }],
    ["automatic origin", { sourceSnapshotId: "snapshot-2", canonicalOrigin: "automatic" }],
  ] as const)("rejects %s before updating Review", async (_label, setup) => {
    const { sql, queries } = createFrameApprovalSql(setup);
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

    await expect(
      repository.changeReviewStatus({
        providerProductId: "provider-frame-1",
        nextStatus: "approved",
        reviewedCategoryChange: { mode: "replace", value: "frame" },
        note: null,
        changedAt: new Date("2026-08-01T00:00:00Z"),
        specExtractorVersion: "spec-rules-v3",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
    expect(queries.some((query) => query.includes("update private.provider_products"))).toBe(false);
    expect(queries.some((query) => query.includes("insert into private.provider_product_review_events"))).toBe(false);
  });

  it("rejects DC plus Wide X under the product row lock without updating Review", async () => {
    const { sql, queries } = createFrameApprovalSql({
      sourceSnapshotId: "snapshot-2",
      title:
        "Kit de cadre GEPRC Mark5 O4 Air Unit Pro DC Wide X Arm 5 pouces",
    });
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

    await expect(
      repository.changeReviewStatus({
        providerProductId: "provider-frame-1",
        nextStatus: "approved",
        reviewedCategoryChange: { mode: "replace", value: "frame" },
        note: null,
        changedAt: new Date("2026-08-01T00:00:00Z"),
        specExtractorVersion: "spec-rules-v3",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });

    expect(queries[0]).toContain("for update");
    expect(queries.some((query) => query.includes("update private.provider_products"))).toBe(false);
    expect(queries.some((query) => query.includes("insert into private.provider_product_review_events"))).toBe(false);
  });

  it("allows DC plus Wide X when the fresh resolution and source event match", async () => {
    const { sql } = createFrameApprovalSql({
      sourceSnapshotId: "snapshot-2",
      title: "GEPRC Mark5 DC Wide X 5 inch frame",
      commercialResolutionEventId: "frame-event-1",
      sourceResolutionEventId: "frame-event-1",
    });
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

    await expect(
      repository.changeReviewStatus({
        providerProductId: "provider-frame-1",
        nextStatus: "approved",
        reviewedCategoryChange: { mode: "replace", value: "frame" },
        note: null,
        changedAt: new Date("2026-08-02T00:00:00Z"),
        specExtractorVersion: "spec-rules-v3",
      }),
    ).resolves.toMatchObject({ changed: true, currentStatus: "approved" });
  });

  it("rejects a source linked to an older resolution event before UPDATE", async () => {
    const { sql, queries } = createFrameApprovalSql({
      sourceSnapshotId: "snapshot-2",
      title: "GEPRC Mark5 DC Wide X 5 inch frame",
      commercialResolutionEventId: "frame-event-2",
      sourceResolutionEventId: "frame-event-1",
    });
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

    await expect(
      repository.changeReviewStatus({
        providerProductId: "provider-frame-1",
        nextStatus: "approved",
        reviewedCategoryChange: { mode: "replace", value: "frame" },
        note: null,
        changedAt: new Date("2026-08-02T00:00:00Z"),
        specExtractorVersion: "spec-rules-v3",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
    expect(queries.some((query) => query.includes("update private.provider_products"))).toBe(false);
    expect(queries.some((query) => query.includes("insert into private.provider_product_review_events"))).toBe(false);
  });
});
