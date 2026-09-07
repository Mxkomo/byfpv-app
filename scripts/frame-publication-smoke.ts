import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, it } from "vitest";
import postgres, { type Sql, type TransactionSql } from "postgres";
import type { FrameSpecifications } from "../src/features/catalog/frame-specifications";
import {
  evaluateFramePublicationQuality,
} from "../src/server/frame-publication-quality";
import {
  publishFrameProviderProduct,
} from "../src/server/frame-publication";
import { createPostgresFramePublicationTransactionRepository } from "../src/server/frame-publication/postgres-frame-publication-repository";
import {
  FRAME_PUBLICATION_SMOKE_USES_REMOTE_DB,
  isFramePublicationSmokeEnabled,
} from "../src/server/frame-publication/frame-publication-smoke";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../src/server/product-spec-extraction/product-spec-extractor";
import {
  prepareFramePublicationDraft,
} from "../src/server/provider-publication-readiness/frame-publication-draft";

type CountExecutor = Sql | TransactionSql;

type CountRow = {
  ingestion_run_count: number;
  snapshot_count: number;
  component_count: number;
  provider_product_count: number;
  extraction_count: number;
  publication_count: number;
  event_count: number;
};

type FixtureIds = {
  ingestionRunId: string;
  snapshotId: string;
  providerProductId: string;
  extractionId: string;
  slug: string;
};

type PublicationStateRow = {
  component_count: number;
  component_category_slug: string | null;
  component_slug: string | null;
  public_component_id: string | null;
  linked_public_component_id: string | null;
  image_url: string | null;
  price_cents: number | null;
  catalog_status: string | null;
  withdrawn_at: Date | null;
  specifications: unknown;
  publication_status: string | null;
  published_event_count: number;
};

type FixturePresenceRow = {
  ingestion_run_count: number;
  snapshot_count: number;
  provider_product_count: number;
  extraction_count: number;
  component_count: number;
  publication_count: number;
  event_count: number;
};

type SmokeSummary = {
  isolatedFixture: true;
  noRealProviderProductTargeted: true;
  publicComponentCreated: boolean;
  publicCategory: "frame";
  slugMatchesFixture: boolean;
  specsExact: boolean;
  priceCentsIsNull: boolean;
  catalogStatus: "active";
  withdrawnAtIsNull: boolean;
  imageUrlIsNull: boolean;
  publicationStatus: "published";
  publicComponentLinked: boolean;
  eventCreated: boolean;
  componentPresentDuringTransaction: boolean;
  noDeleteOccurred: boolean;
  qualityWarningCodesBeforePublication: readonly string[];
  acknowledgedWarnings: readonly string[];
  remoteDbAllowed: false;
  rolledBack: true;
  fixtureAbsentAfterRollback: boolean;
};

const expectedSpecs: FrameSpecifications = {
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16", "19x19"],
  stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
  camera_widths_mm: [19, 20],
  frame_weight_grams: 118,
  frame_format: "freestyle-x",
  digital_vtx_mount_patterns_mm: null,
};

class SmokeRollback extends Error {
  constructor() {
    super("Frame publication smoke rollback.");
    this.name = "SmokeRollback";
  }
}

async function readCounts(executor: CountExecutor) {
  const rows = (await executor`
    select
      (
        select count(*)::int
        from private.provider_ingestion_runs
      ) as ingestion_run_count,
      (
        select count(*)::int
        from private.provider_product_snapshots
      ) as snapshot_count,
      (
        select count(*)::int
        from public.components
      ) as component_count,
      (
        select count(*)::int
        from private.provider_products
      ) as provider_product_count,
      (
        select count(*)::int
        from private.provider_product_spec_extractions
      ) as extraction_count,
      (
        select count(*)::int
        from private.provider_product_publications
      ) as publication_count,
      (
        select count(*)::int
        from private.provider_product_publication_events
      ) as event_count
  `) as CountRow[];

  if (!rows[0]) {
    throw new Error("Frame publication smoke count failed.");
  }

  return rows[0];
}

async function assertFrameCategoryExists(transaction: TransactionSql) {
  const rows = (await transaction`
    select id
    from public.component_categories
    where slug = 'frame'
  `) as Array<{ id: string }>;

  if (rows.length !== 1) {
    throw new Error(
      "Frame publication smoke requires exactly one frame category.",
    );
  }
}

async function createFramePublicationFixture(transaction: TransactionSql) {
  await assertFrameCategoryExists(transaction);

  const now = new Date();
  const suffix = randomUUID();
  const ids: FixtureIds = {
    ingestionRunId: randomUUID(),
    snapshotId: randomUUID(),
    providerProductId: randomUUID(),
    extractionId: randomUUID(),
    slug: `byfpv-frame-publication-smoke-${suffix}`,
  };
  const externalProductId = `frame-publication-smoke-${suffix}`;

  await transaction`
    insert into private.provider_ingestion_runs (
      id,
      provider,
      source_query,
      requested_limit,
      status,
      started_at,
      finished_at,
      fetched_count,
      stored_count,
      error_count
    )
    values (
      ${ids.ingestionRunId},
      'aliexpress',
      'frame-publication-smoke-fixture',
      1,
      'succeeded',
      ${now},
      ${now},
      1,
      1,
      0
    )
  `;

  await transaction`
    insert into private.provider_product_snapshots (
      id,
      ingestion_run_id,
      provider,
      external_product_id,
      raw_payload,
      payload_hash,
      fetched_at
    )
    values (
      ${ids.snapshotId},
      ${ids.ingestionRunId},
      'aliexpress',
      ${externalProductId},
      ${transaction.json({ fixture: "frame-publication-smoke" })},
      ${`frame-publication-smoke-${suffix}`},
      ${now}
    )
  `;

  await transaction`
    insert into private.provider_products (
      id,
      provider,
      external_product_id,
      title,
      image_url,
      product_url,
      affiliate_url,
      price_amount,
      price_currency,
      review_status,
      first_seen_at,
      last_seen_at,
      last_ingestion_run_id,
      last_snapshot_id,
      created_at,
      updated_at,
      reviewed_category,
      classification_category,
      classification_confidence,
      classification_score,
      classification_reasons,
      classified_at,
      classification_version
    )
    values (
      ${ids.providerProductId},
      'aliexpress',
      ${externalProductId},
      'ByFPV Synthetic 5 inch 225mm Wheelbase FPV Frame Kit',
      'https://example.test/provider-frame-smoke.jpg',
      null,
      null,
      '129.99',
      'EUR',
      'approved',
      ${now},
      ${now},
      ${ids.ingestionRunId},
      ${ids.snapshotId},
      ${now},
      ${now},
      'frame',
      'frame',
      'high',
      95,
      ${transaction.json([
        {
          code: "frame.smoke",
          evidence: "5 inch 225mm Wheelbase FPV Frame Kit",
        },
      ])},
      ${now},
      'rules-v1'
    )
  `;

  await transaction`
    insert into private.provider_product_spec_extractions (
      id,
      provider_product_id,
      category,
      extractor_version,
      specs,
      extracted_at,
      created_at,
      updated_at
    )
    values (
      ${ids.extractionId},
      ${ids.providerProductId},
      'frame',
      ${FPV_PRODUCT_SPEC_EXTRACTOR_VERSION},
      ${transaction.json({
        supportedPropSizeIn: {
          value: 5,
          confidence: "high",
          evidence: "5 inch",
        },
        wheelbaseMm: {
          value: 225,
          confidence: "high",
          evidence: "225mm wheelbase",
        },
      })},
      ${now},
      ${now},
      ${now}
    )
  `;

  return ids;
}

async function readQualityWarningCodesBeforePublication({
  repository,
  fixture,
}: {
  repository: ReturnType<
    typeof createPostgresFramePublicationTransactionRepository
  >;
  fixture: FixtureIds;
}) {
  return repository.withTransaction(async (transaction) => {
    const locked = await transaction.lockProviderProductForPublication({
      providerProductId: fixture.providerProductId,
    });

    if (!locked) {
      throw new Error("Frame publication smoke provider lock failed.");
    }

    const source = await transaction.getFramePublicationSource({
      providerProductId: fixture.providerProductId,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    if (!source || source.providerProduct.reviewedCategory !== "frame") {
      throw new Error("Frame publication smoke source read failed.");
    }

    const extraction =
      source.extraction?.category === "frame" ? source.extraction : null;
    const draft = prepareFramePublicationDraft({
      providerProduct: {
        providerProductId: source.providerProduct.id,
        reviewStatus: source.providerProduct.reviewStatus,
        reviewedCategory: source.providerProduct.reviewedCategory,
        title: source.providerProduct.title,
        imageUrl: source.providerProduct.imageUrl,
        classification: source.providerProduct.classification,
      },
      extraction,
      overrides: {
        brand: "ByFPV Smoke",
        model: "Rollback Frame",
        slug: fixture.slug,
        description: null,
        imageUrl: null,
        specifications: expectedSpecs,
      },
    });
    const quality = evaluateFramePublicationQuality({
      providerTitle: source.providerProduct.title,
      reviewedCategory: "frame",
      classification: source.providerProduct.classification,
      draft,
      extraction,
    });

    if (quality.blockers.length > 0) {
      throw new Error(
        `Frame publication smoke fixture produced quality blockers: ${quality.blockers.map((blocker) => blocker.code).join(",")}`,
      );
    }

    return quality.warnings.map((warning) => warning.code);
  });
}

async function readPublicationState(
  transaction: TransactionSql,
  fixture: FixtureIds,
) {
  const rows = (await transaction`
    select
      (
        select count(*)::int
        from public.components component
        where component.slug = ${fixture.slug}
      ) as component_count,
      category.slug as component_category_slug,
      component.slug as component_slug,
      component.id as public_component_id,
      publication.public_component_id as linked_public_component_id,
      component.image_url,
      component.price_cents,
      component.catalog_status,
      component.withdrawn_at,
      component.specifications,
      publication.publication_status,
      (
        select count(*)::int
        from private.provider_product_publication_events event
        where event.provider_product_id = ${fixture.providerProductId}
          and event.next_status = 'published'
      ) as published_event_count
    from private.provider_product_publications publication
    join public.components component
      on component.id = publication.public_component_id
    join public.component_categories category
      on category.id = component.category_id
    where publication.provider_product_id = ${fixture.providerProductId}
  `) as PublicationStateRow[];

  if (!rows[0]) {
    throw new Error("Frame publication smoke state read failed.");
  }

  return rows[0];
}

async function readFixturePresence(executor: CountExecutor, fixture: FixtureIds) {
  const rows = (await executor`
    select
      (
        select count(*)::int
        from private.provider_ingestion_runs
        where id = ${fixture.ingestionRunId}
      ) as ingestion_run_count,
      (
        select count(*)::int
        from private.provider_product_snapshots
        where id = ${fixture.snapshotId}
      ) as snapshot_count,
      (
        select count(*)::int
        from private.provider_products
        where id = ${fixture.providerProductId}
      ) as provider_product_count,
      (
        select count(*)::int
        from private.provider_product_spec_extractions
        where id = ${fixture.extractionId}
      ) as extraction_count,
      (
        select count(*)::int
        from public.components
        where slug = ${fixture.slug}
      ) as component_count,
      (
        select count(*)::int
        from private.provider_product_publications
        where provider_product_id = ${fixture.providerProductId}
      ) as publication_count,
      (
        select count(*)::int
        from private.provider_product_publication_events
        where provider_product_id = ${fixture.providerProductId}
      ) as event_count
  `) as FixturePresenceRow[];

  if (!rows[0]) {
    throw new Error("Frame publication smoke fixture presence check failed.");
  }

  return rows[0];
}

function expectNoFixturePresence(presence: FixturePresenceRow) {
  expect(presence.ingestion_run_count).toBe(0);
  expect(presence.snapshot_count).toBe(0);
  expect(presence.provider_product_count).toBe(0);
  expect(presence.extraction_count).toBe(0);
  expect(presence.component_count).toBe(0);
  expect(presence.publication_count).toBe(0);
  expect(presence.event_count).toBe(0);
}

describe("frame publication smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    expect(FRAME_PUBLICATION_SMOKE_USES_REMOTE_DB).toBe(false);

    if (!isFramePublicationSmokeEnabled(process.env)) {
      console.info(
        "Frame publication smoke skipped: set FRAME_PUBLICATION_SMOKE_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote frame publication DB refused.");
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });
    let fixture: FixtureIds | null = null;
    let summary: Omit<
      SmokeSummary,
      "rolledBack" | "fixtureAbsentAfterRollback"
    > | null = null;

    try {
      const before = await readCounts(sql);

      try {
        await sql.begin(async (transaction) => {
          fixture = await createFramePublicationFixture(transaction);
          const repository =
            createPostgresFramePublicationTransactionRepository({
              transaction,
            });
          const qualityWarningCodesBeforePublication =
            await readQualityWarningCodesBeforePublication({
              repository,
              fixture,
            });

          if (qualityWarningCodesBeforePublication.length > 0) {
            throw new Error(
              `Frame publication smoke fixture produced quality warnings: ${qualityWarningCodesBeforePublication.join(",")}`,
            );
          }

          const result = await publishFrameProviderProduct({
            repository,
            input: {
              providerProductId: fixture.providerProductId,
              overrides: {
                brand: "ByFPV Smoke",
                model: "Rollback Frame",
                slug: fixture.slug,
                description: null,
                imageUrl: null,
                specifications: expectedSpecs,
              },
            },
          });

          expect(result.publicComponentId).toBeTruthy();
          expect(result.publicationStatus).toBe("published");
          expect(result.acknowledgedWarningCodes).toEqual([]);

          const state = await readPublicationState(transaction, fixture);

          expect(state.component_count).toBe(1);
          expect(state.component_category_slug).toBe("frame");
          expect(state.component_slug).toBe(fixture.slug);
          expect(state.public_component_id).toBe(result.publicComponentId);
          expect(state.linked_public_component_id).toBe(
            result.publicComponentId,
          );
          expect(state.specifications).toEqual(expectedSpecs);
          expect(state.price_cents).toBeNull();
          expect(state.catalog_status).toBe("active");
          expect(state.withdrawn_at).toBeNull();
          expect(state.image_url).toBeNull();
          expect(state.publication_status).toBe("published");
          expect(state.published_event_count).toBe(1);

          const inside = await readCounts(transaction);

          expect(inside.ingestion_run_count).toBe(
            before.ingestion_run_count + 1,
          );
          expect(inside.snapshot_count).toBe(before.snapshot_count + 1);
          expect(inside.component_count).toBe(before.component_count + 1);
          expect(inside.provider_product_count).toBe(
            before.provider_product_count + 1,
          );
          expect(inside.extraction_count).toBe(before.extraction_count + 1);
          expect(inside.publication_count).toBe(before.publication_count + 1);
          expect(inside.event_count).toBe(before.event_count + 1);

          summary = {
            isolatedFixture: true,
            noRealProviderProductTargeted: true,
            publicComponentCreated: state.component_count === 1,
            publicCategory: "frame",
            slugMatchesFixture: state.component_slug === fixture.slug,
            specsExact: isDeepStrictEqual(state.specifications, expectedSpecs),
            priceCentsIsNull: state.price_cents === null,
            catalogStatus: "active",
            withdrawnAtIsNull: state.withdrawn_at === null,
            imageUrlIsNull: state.image_url === null,
            publicationStatus: "published",
            publicComponentLinked:
              state.public_component_id === result.publicComponentId &&
              state.linked_public_component_id === result.publicComponentId,
            eventCreated: state.published_event_count === 1,
            componentPresentDuringTransaction: state.component_count === 1,
            noDeleteOccurred:
              inside.component_count === before.component_count + 1,
            qualityWarningCodesBeforePublication,
            acknowledgedWarnings: result.acknowledgedWarningCodes,
            remoteDbAllowed: false,
          };

          throw new SmokeRollback();
        });
      } catch (error) {
        if (!(error instanceof SmokeRollback)) {
          throw error;
        }
      }

      const after = await readCounts(sql);
      const finalFixture = fixture;

      expect(after).toEqual(before);

      if (!finalFixture || summary === null) {
        throw new Error("Frame publication smoke fixture did not run.");
      }

      const finalPresence = await readFixturePresence(sql, finalFixture);
      expectNoFixturePresence(finalPresence);

      const finalSummaryBase = summary as Omit<
        SmokeSummary,
        "rolledBack" | "fixtureAbsentAfterRollback"
      >;
      const finalSummary: SmokeSummary = {
        ...finalSummaryBase,
        rolledBack: true,
        fixtureAbsentAfterRollback: true,
      };

      expect(finalSummary.isolatedFixture).toBe(true);
      expect(finalSummary.noRealProviderProductTargeted).toBe(true);
      expect(finalSummary.publicComponentCreated).toBe(true);
      expect(finalSummary.publicCategory).toBe("frame");
      expect(finalSummary.slugMatchesFixture).toBe(true);
      expect(finalSummary.specsExact).toBe(true);
      expect(finalSummary.priceCentsIsNull).toBe(true);
      expect(finalSummary.catalogStatus).toBe("active");
      expect(finalSummary.withdrawnAtIsNull).toBe(true);
      expect(finalSummary.imageUrlIsNull).toBe(true);
      expect(finalSummary.publicationStatus).toBe("published");
      expect(finalSummary.publicComponentLinked).toBe(true);
      expect(finalSummary.eventCreated).toBe(true);
      expect(finalSummary.componentPresentDuringTransaction).toBe(true);
      expect(finalSummary.noDeleteOccurred).toBe(true);
      expect(finalSummary.qualityWarningCodesBeforePublication).toEqual([]);
      expect(finalSummary.acknowledgedWarnings).toEqual([]);
      expect(finalSummary.remoteDbAllowed).toBe(false);
      expect(finalSummary.rolledBack).toBe(true);
      expect(finalSummary.fixtureAbsentAfterRollback).toBe(true);

      console.info(JSON.stringify(finalSummary, null, 2));
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
