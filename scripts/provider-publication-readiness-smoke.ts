import { describe, expect, it } from "vitest";
import postgres, { type Sql } from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../src/server/product-spec-extraction/product-spec-extractor";
import { loadPropellerPublicationReadinessDraft } from "../src/server/provider-publication-readiness";
import { createPostgresProviderPublicationReadinessRepository } from "../src/server/provider-publication-readiness/postgres-provider-publication-readiness-repository";
import {
  isProviderPublicationReadinessSmokeEnabled,
  PROVIDER_PUBLICATION_READINESS_SMOKE_USES_REMOTE_DB,
} from "../src/server/provider-publication-readiness/provider-publication-readiness-smoke";

type CandidateRow = {
  id: string;
};

type ReadinessSmokeSummary = {
  providerProductFound: boolean;
  providerReviewStatus: string | null;
  reviewedCategory: string | null;
  currentVersionExtractionFound: boolean;
  extractionCategory: string | null;
  eligibleApprovedPropeller: boolean;
  draftPrepared: boolean;
  readinessStatus: string | null;
};

async function findProviderProductId(sql: Sql) {
  const rows = (await sql`
    select id
    from private.provider_products
    order by created_at asc, id asc
    limit 1
  `) as CandidateRow[];

  return rows[0]?.id ?? null;
}

describe("provider publication readiness smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (!isProviderPublicationReadinessSmokeEnabled(process.env)) {
      console.info(
        "Provider publication readiness smoke skipped: set PROVIDER_PUBLICATION_READINESS_ALLOW_DB_READ=1.",
      );
      return;
    }

    expect(PROVIDER_PUBLICATION_READINESS_SMOKE_USES_REMOTE_DB).toBe(false);

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote provider publication readiness DB refused.");
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });
    let summary: ReadinessSmokeSummary | null = null;

    try {
      const providerProductId = await findProviderProductId(sql);

      if (!providerProductId) {
        summary = {
          providerProductFound: false,
          providerReviewStatus: null,
          reviewedCategory: null,
          currentVersionExtractionFound: false,
          extractionCategory: null,
          eligibleApprovedPropeller: false,
          draftPrepared: false,
          readinessStatus: null,
        };
        throw new Error(
          "Provider publication readiness smoke found no provider product.",
        );
      }

      const repository = createPostgresProviderPublicationReadinessRepository({
        config: dbConfig,
        sql,
      });
      const source = await repository.getPropellerReadinessSource({
        providerProductId,
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      });

      expect(source).not.toBeNull();

      if (!source) {
        throw new Error(
          "Provider publication readiness smoke did not load its selected provider product.",
        );
      }

      const eligibleApprovedPropeller =
        source.providerProduct.reviewStatus === "approved" &&
        source.providerProduct.reviewedCategory === "propeller" &&
        (source.extraction === null || source.extraction.category === "propeller");
      let draftPrepared = false;
      let readinessStatus: string | null = null;

      if (eligibleApprovedPropeller) {
        const draft = await loadPropellerPublicationReadinessDraft({
          repository,
          providerProductId,
        });

        draftPrepared = true;
        readinessStatus = draft.readiness.status;
      }

      summary = {
        providerProductFound: true,
        providerReviewStatus: source.providerProduct.reviewStatus,
        reviewedCategory: source.providerProduct.reviewedCategory,
        currentVersionExtractionFound: source.extraction !== null,
        extractionCategory: source.extraction?.category ?? null,
        eligibleApprovedPropeller,
        draftPrepared,
        readinessStatus,
      };

      console.info(JSON.stringify(summary, null, 2));
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
