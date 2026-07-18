import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, it } from "vitest";
import postgres, { type Sql, type TransactionSql } from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { publishMotorProviderProduct } from "../src/server/motor-publication";
import { createPostgresMotorPublicationTransactionRepository } from "../src/server/motor-publication/postgres-motor-publication-repository";
import {
  MOTOR_PUBLICATION_SMOKE_USES_REMOTE_DB,
  isMotorPublicationSmokeEnabled,
} from "../src/server/motor-publication/motor-publication-smoke";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../src/server/product-spec-extraction/product-spec-extractor";

type CountExecutor = Sql | TransactionSql;

type CountRow = {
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
  price_cents: number | null;
  catalog_status: string | null;
  withdrawn_at: Date | null;
  specifications: unknown;
  publication_status: string | null;
  event_count: number;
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
  publicComponentCreated: boolean;
  publicCategory: "motor";
  specsExact: boolean;
  priceCentsIsNull: boolean;
  catalogStatus: "active";
  publicationStatus: "published";
  eventCreated: boolean;
  rolledBack: true;
  fixtureAbsentAfterRollback: boolean;
  remoteDbAllowed: false;
};

class SmokeRollback extends Error {
  constructor() {
    super("Motor publication smoke rollback.");
    this.name = "SmokeRollback";
  }
}

async function readCounts(executor: CountExecutor) {
  const rows = (await executor`
    select
      (select count(*)::int from public.components) as component_count,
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
    throw new Error("Motor publication smoke count failed.");
  }

  return rows[0];
}

async function readMotorCategoryId(transaction: TransactionSql) {
  const rows = (await transaction`
    select id
    from public.component_categories
    where slug = 'motor'
  `) as Array<{ id: string }>;

  if (rows.length !== 1) {
    throw new Error("Motor publication smoke requires exactly one motor category.");
  }

  const row = rows[0];

  if (!row) {
    throw new Error("Motor publication smoke motor category read failed.");
  }

  return row.id;
}

async function createMotorPublicationFixture(transaction: TransactionSql) {
  await readMotorCategoryId(transaction);

  const now = new Date();
  const suffix = randomUUID();
  const ids: FixtureIds = {
    ingestionRunId: randomUUID(),
    snapshotId: randomUUID(),
    providerProductId: randomUUID(),
    extractionId: randomUUID(),
    slug: `byfpv-motor-publication-smoke-${suffix}`,
  };
  const externalProductId = `motor-publication-smoke-${suffix}`;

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
      'motor-publication-smoke-fixture',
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
      ${transaction.json({ fixture: "motor-publication-smoke" })},
      ${`motor-publication-smoke-${suffix}`},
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
      'Motor Publication Smoke Fixture 2207 1950KV brushless motor',
      null,
      null,
      null,
      null,
      null,
      'approved',
      ${now},
      ${now},
      ${ids.ingestionRunId},
      ${ids.snapshotId},
      ${now},
      ${now},
      'motor',
      'motor',
      'high',
      90,
      ${transaction.json([{ code: "motor.smoke", evidence: "2207 1950KV" }])},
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
      'motor',
      ${FPV_PRODUCT_SPEC_EXTRACTOR_VERSION},
      ${transaction.json({
        kv: { value: 1950, confidence: "high", evidence: "1950KV" },
        statorDiameterMm: { value: 22, confidence: "high", evidence: "2207" },
        statorHeightMm: { value: 7, confidence: "high", evidence: "2207" },
      })},
      ${now},
      ${now},
      ${now}
    )
  `;

  return ids;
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
      component.price_cents,
      component.catalog_status,
      component.withdrawn_at,
      component.specifications,
      publication.publication_status,
      (
        select count(*)::int
        from private.provider_product_publication_events event
        where event.provider_product_id = ${fixture.providerProductId}
      ) as event_count
    from private.provider_product_publications publication
    join public.components component
      on component.id = publication.public_component_id
    join public.component_categories category
      on category.id = component.category_id
    where publication.provider_product_id = ${fixture.providerProductId}
  `) as PublicationStateRow[];

  if (!rows[0]) {
    throw new Error("Motor publication smoke state read failed.");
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
    throw new Error("Motor publication smoke fixture presence check failed.");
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

describe("motor publication smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    expect(MOTOR_PUBLICATION_SMOKE_USES_REMOTE_DB).toBe(false);

    if (!isMotorPublicationSmokeEnabled(process.env)) {
      console.info(
        "Motor publication smoke skipped: set MOTOR_PUBLICATION_SMOKE_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote motor publication DB refused.");
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });
    let fixture: FixtureIds | null = null;
    let summary: Omit<SmokeSummary, "rolledBack" | "fixtureAbsentAfterRollback"> | null = null;

    try {
      const before = await readCounts(sql);

      try {
        await sql.begin(async (transaction) => {
          fixture = await createMotorPublicationFixture(transaction);

          const repository = createPostgresMotorPublicationTransactionRepository({
            transaction,
          });
          const result = await publishMotorProviderProduct({
            repository,
            input: {
              providerProductId: fixture.providerProductId,
              overrides: {
                brand: "ByFPV Smoke",
                model: "Motor Publication Fixture",
                slug: fixture.slug,
                description: null,
                imageUrl: null,
                specifications: {
                  stator_width_mm: 22,
                  stator_height_mm: 7,
                  kv: 1950,
                  mount_pattern_mm: "16x16",
                  propeller_mount_type: "standard-shaft",
                  shaft_diameter_mm: 5,
                  motor_weight_grams: 33,
                  min_battery_cells: 4,
                  max_battery_cells: 6,
                },
              },
            },
          });

          expect(result.publicComponentId).toBeTruthy();
          expect(result.publicationStatus).toBe("published");

          const state = await readPublicationState(transaction, fixture);
          const expectedSpecs = {
            stator_width_mm: 22,
            stator_height_mm: 7,
            kv: 1950,
            mount_pattern_mm: "16x16",
            propeller_mount_type: "standard-shaft",
            shaft_diameter_mm: 5,
            motor_weight_grams: 33,
            min_battery_cells: 4,
            max_battery_cells: 6,
          };

          expect(state.component_count).toBe(1);
          expect(state.component_category_slug).toBe("motor");
          expect(state.component_slug).toBe(fixture.slug);
          expect(state.specifications).toEqual(expectedSpecs);
          expect(state.price_cents).toBeNull();
          expect(state.catalog_status).toBe("active");
          expect(state.withdrawn_at).toBeNull();
          expect(state.publication_status).toBe("published");
          expect(state.event_count).toBe(1);

          const inside = await readCounts(transaction);

          expect(inside.component_count).toBe(before.component_count + 1);
          expect(inside.provider_product_count).toBe(
            before.provider_product_count + 1,
          );
          expect(inside.extraction_count).toBe(before.extraction_count + 1);
          expect(inside.publication_count).toBe(before.publication_count + 1);
          expect(inside.event_count).toBe(before.event_count + 1);

          summary = {
            isolatedFixture: true,
            publicComponentCreated: state.component_count === 1,
            publicCategory: "motor",
            specsExact: isDeepStrictEqual(state.specifications, expectedSpecs),
            priceCentsIsNull: state.price_cents === null,
            catalogStatus: "active",
            publicationStatus: "published",
            eventCreated: state.event_count === 1,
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

      expect(after.component_count).toBe(before.component_count);
      expect(after.provider_product_count).toBe(before.provider_product_count);
      expect(after.extraction_count).toBe(before.extraction_count);
      expect(after.publication_count).toBe(before.publication_count);
      expect(after.event_count).toBe(before.event_count);

      if (!finalFixture || summary === null) {
        throw new Error("Motor publication smoke fixture did not run.");
      }

      const finalSummary = summary as Omit<
        SmokeSummary,
        "rolledBack" | "fixtureAbsentAfterRollback"
      >;

      const finalPresence = await readFixturePresence(sql, finalFixture);
      expectNoFixturePresence(finalPresence);
      expect(finalSummary.specsExact).toBe(true);

      console.info(
        JSON.stringify(
          {
            ...finalSummary,
            rolledBack: true,
            fixtureAbsentAfterRollback: true,
          } satisfies SmokeSummary,
          null,
          2,
        ),
      );
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
