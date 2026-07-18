import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import postgres, { type Sql, type TransactionSql } from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import {
  MOTOR_PUBLICATION_WITHDRAWAL_SMOKE_USES_REMOTE_DB,
  isMotorPublicationWithdrawalSmokeEnabled,
} from "../src/server/motor-publication-withdrawal/motor-publication-withdrawal-smoke";
import { createPostgresMotorPublicationWithdrawalTransactionRepository } from "../src/server/motor-publication-withdrawal/postgres-motor-publication-withdrawal-repository";
import { withdrawPublishedMotor } from "../src/server/motor-publication-withdrawal";

type CountExecutor = Sql | TransactionSql;

type CountRow = {
  component_count: number;
  provider_product_count: number;
  publication_count: number;
  event_count: number;
};

type FixtureIds = {
  ingestionRunId: string;
  snapshotId: string;
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  slug: string;
};

type WithdrawalStateRow = {
  component_count: number;
  catalog_status: string | null;
  withdrawn_at: Date | null;
  publication_withdrawn_at: Date | null;
  category_slug: string | null;
  publication_status: string | null;
  public_component_id_preserved: boolean;
  withdrawal_event_count: number;
  latest_event_note: string | null;
};

type FixturePresenceRow = {
  ingestion_run_count: number;
  snapshot_count: number;
  provider_product_count: number;
  component_count: number;
  publication_count: number;
  event_count: number;
};

type SmokeSummary = {
  isolatedFixture: true;
  publicComponentWithdrawn: boolean;
  publicCategory: "motor";
  withdrawnAtSet: boolean;
  publicationStatus: "withdrawn";
  componentLinkPreserved: boolean;
  withdrawalEventCreated: boolean;
  withdrawalReasonRecorded: boolean;
  historicalReasonPreserved: boolean;
  withdrawnTimestampsMatch: boolean;
  secondWithdrawalIdempotent: boolean;
  noSecondWithdrawalEvent: boolean;
  componentStillExists: boolean;
  noDeleteOccurred: boolean;
  remoteDbAllowed: false;
  rolledBack: true;
  fixtureAbsentAfterRollback: true;
};

class SmokeRollback extends Error {
  constructor() {
    super("Motor publication withdrawal smoke rollback.");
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
        from private.provider_product_publications
      ) as publication_count,
      (
        select count(*)::int
        from private.provider_product_publication_events
      ) as event_count
  `) as CountRow[];

  if (!rows[0]) {
    throw new Error("Motor withdrawal smoke count failed.");
  }

  return rows[0];
}

async function readMotorCategoryId(transaction: TransactionSql) {
  const rows = (await transaction`
    select id
    from public.component_categories
    where slug = 'motor'
  `) as Array<{ id: string }>;

  if (rows.length !== 1 || !rows[0]) {
    throw new Error("Motor withdrawal smoke requires exactly one motor category.");
  }

  return rows[0].id;
}

async function createWithdrawalFixture(transaction: TransactionSql) {
  const now = new Date();
  const suffix = randomUUID();
  const ids: FixtureIds = {
    ingestionRunId: randomUUID(),
    snapshotId: randomUUID(),
    providerProductId: randomUUID(),
    publicComponentId: randomUUID(),
    publicationId: randomUUID(),
    slug: `byfpv-motor-withdrawal-smoke-${suffix}`,
  };
  const categoryId = await readMotorCategoryId(transaction);
  const externalProductId = `motor-withdrawal-smoke-${suffix}`;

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
      'motor-withdrawal-smoke-fixture',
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
      ${transaction.json({ fixture: "motor-withdrawal-smoke" })},
      ${`motor-withdrawal-smoke-${suffix}`},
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
      reviewed_category
    )
    values (
      ${ids.providerProductId},
      'aliexpress',
      ${externalProductId},
      'Motor Withdrawal Smoke Fixture',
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
      'motor'
    )
  `;

  await transaction`
    insert into public.components (
      id,
      category_id,
      brand,
      model,
      slug,
      description,
      image_url,
      specifications,
      price_cents,
      catalog_status,
      withdrawn_at
    )
    values (
      ${ids.publicComponentId},
      ${categoryId},
      'ByFPV Smoke',
      'Motor Withdrawal Smoke Fixture',
      ${ids.slug},
      null,
      null,
      ${transaction.json({
        stator_width_mm: 22,
        stator_height_mm: 7,
        kv: 1950,
        mount_pattern_mm: "16x16",
        propeller_mount_type: "standard-shaft",
        shaft_diameter_mm: 5,
        motor_weight_grams: 33.5,
        min_battery_cells: 4,
        max_battery_cells: 6,
      })},
      null,
      'active',
      null
    )
  `;

  await transaction`
    insert into private.provider_product_publications (
      id,
      provider_product_id,
      public_component_id,
      publication_status,
      created_at,
      updated_at,
      published_at,
      withdrawn_at
    )
    values (
      ${ids.publicationId},
      ${ids.providerProductId},
      ${ids.publicComponentId},
      'published',
      ${now},
      ${now},
      ${now},
      null
    )
  `;

  await transaction`
    insert into private.provider_product_publication_events (
      publication_id,
      provider_product_id,
      previous_status,
      next_status,
      previous_public_component_id,
      next_public_component_id,
      note,
      created_at
    )
    values (
      ${ids.publicationId},
      ${ids.providerProductId},
      null,
      'published',
      null,
      ${ids.publicComponentId},
      'motor-withdrawal-smoke-initial-publication',
      ${now}
    )
  `;

  return ids;
}

async function readWithdrawalState(
  transaction: TransactionSql,
  fixture: FixtureIds,
) {
  const rows = (await transaction`
    select
      (
        select count(*)::int
        from public.components component
        where component.id = ${fixture.publicComponentId}
      ) as component_count,
      component.catalog_status,
      component.withdrawn_at,
      publication.withdrawn_at as publication_withdrawn_at,
      category.slug as category_slug,
      publication.publication_status,
      publication.public_component_id = ${fixture.publicComponentId}
        as public_component_id_preserved,
      (
        select count(*)::int
        from private.provider_product_publication_events event
        where event.provider_product_id = ${fixture.providerProductId}
          and event.next_status = 'withdrawn'
      ) as withdrawal_event_count,
      (
        select (array_agg(event.note order by event.created_at desc, event.id desc))[1]
        from private.provider_product_publication_events event
        where event.provider_product_id = ${fixture.providerProductId}
      ) as latest_event_note
    from private.provider_product_publications publication
    join public.components component
      on component.id = publication.public_component_id
    join public.component_categories category
      on category.id = component.category_id
    where publication.provider_product_id = ${fixture.providerProductId}
  `) as WithdrawalStateRow[];

  if (!rows[0]) {
    throw new Error("Motor withdrawal smoke state read failed.");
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
        from public.components
        where id = ${fixture.publicComponentId}
          or slug = ${fixture.slug}
      ) as component_count,
      (
        select count(*)::int
        from private.provider_product_publications
        where id = ${fixture.publicationId}
          or provider_product_id = ${fixture.providerProductId}
      ) as publication_count,
      (
        select count(*)::int
        from private.provider_product_publication_events
        where publication_id = ${fixture.publicationId}
          or provider_product_id = ${fixture.providerProductId}
      ) as event_count
  `) as FixturePresenceRow[];

  if (!rows[0]) {
    throw new Error("Motor withdrawal smoke fixture presence check failed.");
  }

  return rows[0];
}

function expectNoFixturePresence(presence: FixturePresenceRow) {
  expect(presence.ingestion_run_count).toBe(0);
  expect(presence.snapshot_count).toBe(0);
  expect(presence.provider_product_count).toBe(0);
  expect(presence.component_count).toBe(0);
  expect(presence.publication_count).toBe(0);
  expect(presence.event_count).toBe(0);
}

describe("motor publication withdrawal smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    expect(MOTOR_PUBLICATION_WITHDRAWAL_SMOKE_USES_REMOTE_DB).toBe(false);

    if (!isMotorPublicationWithdrawalSmokeEnabled(process.env)) {
      console.info(
        "Motor publication withdrawal smoke skipped: set MOTOR_PUBLICATION_WITHDRAWAL_SMOKE_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote motor publication withdrawal DB refused.");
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
          fixture = await createWithdrawalFixture(transaction);
          const repository =
            createPostgresMotorPublicationWithdrawalTransactionRepository({
              transaction,
            });
          const result = await withdrawPublishedMotor({
            repository,
            input: {
              providerProductId: fixture.providerProductId,
              reasonCode: "test-data",
            },
          });

          expect(result.publicComponentId).toBe(fixture.publicComponentId);
          expect(result.publicationStatus).toBe("withdrawn");
          expect(result.componentCatalogStatus).toBe("withdrawn");
          expect(result.changed).toBe(true);

          const firstState = await readWithdrawalState(transaction, fixture);
          const withdrawnAt = firstState.withdrawn_at;

          expect(firstState.component_count).toBe(1);
          expect(firstState.catalog_status).toBe("withdrawn");
          expect(firstState.category_slug).toBe("motor");
          expect(withdrawnAt).not.toBeNull();
          expect(firstState.publication_status).toBe("withdrawn");
          expect(firstState.publication_withdrawn_at).toEqual(withdrawnAt);
          expect(firstState.public_component_id_preserved).toBe(true);
          expect(firstState.withdrawal_event_count).toBe(1);
          expect(firstState.latest_event_note).toBe("withdrawal-reason:test-data");

          const second = await withdrawPublishedMotor({
            repository,
            input: {
              providerProductId: fixture.providerProductId,
              reasonCode: "duplicate",
            },
          });
          const secondState = await readWithdrawalState(transaction, fixture);

          expect(second.changed).toBe(false);
          expect(second.reasonCode).toBe("test-data");
          expect(secondState.withdrawal_event_count).toBe(1);
          expect(secondState.withdrawn_at).toEqual(withdrawnAt);
          expect(secondState.publication_withdrawn_at).toEqual(withdrawnAt);

          const inside = await readCounts(transaction);

          expect(inside.component_count).toBe(before.component_count + 1);
          expect(inside.provider_product_count).toBe(
            before.provider_product_count + 1,
          );
          expect(inside.publication_count).toBe(before.publication_count + 1);
          expect(inside.event_count).toBe(before.event_count + 2);

          summary = {
            isolatedFixture: true,
            publicComponentWithdrawn: firstState.catalog_status === "withdrawn",
            publicCategory: "motor",
            withdrawnAtSet: firstState.withdrawn_at !== null,
            publicationStatus: "withdrawn",
            componentLinkPreserved: firstState.public_component_id_preserved,
            withdrawalEventCreated: firstState.withdrawal_event_count === 1,
            withdrawalReasonRecorded:
              firstState.latest_event_note === "withdrawal-reason:test-data",
            historicalReasonPreserved: second.reasonCode === "test-data",
            withdrawnTimestampsMatch:
              firstState.publication_withdrawn_at?.getTime() ===
              firstState.withdrawn_at?.getTime(),
            secondWithdrawalIdempotent: second.changed === false,
            noSecondWithdrawalEvent: secondState.withdrawal_event_count === 1,
            componentStillExists: firstState.component_count === 1,
            noDeleteOccurred: inside.component_count === before.component_count + 1,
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
      const finalSummary = summary as Omit<
        SmokeSummary,
        "rolledBack" | "fixtureAbsentAfterRollback"
      > | null;

      if (!finalFixture || !finalSummary) {
        throw new Error("Motor withdrawal smoke fixture did not run.");
      }

      expect(after.component_count).toBe(before.component_count);
      expect(after.provider_product_count).toBe(before.provider_product_count);
      expect(after.publication_count).toBe(before.publication_count);
      expect(after.event_count).toBe(before.event_count);

      expectNoFixturePresence(await readFixturePresence(sql, finalFixture));

      const finalSummaryWithRollback = {
        ...finalSummary,
        rolledBack: true,
        fixtureAbsentAfterRollback: true,
      } satisfies SmokeSummary;

      expect(finalSummaryWithRollback.isolatedFixture).toBe(true);
      expect(finalSummaryWithRollback.publicComponentWithdrawn).toBe(true);
      expect(finalSummaryWithRollback.publicCategory).toBe("motor");
      expect(finalSummaryWithRollback.withdrawnAtSet).toBe(true);
      expect(finalSummaryWithRollback.publicationStatus).toBe("withdrawn");
      expect(finalSummaryWithRollback.componentLinkPreserved).toBe(true);
      expect(finalSummaryWithRollback.withdrawalEventCreated).toBe(true);
      expect(finalSummaryWithRollback.withdrawalReasonRecorded).toBe(true);
      expect(finalSummaryWithRollback.historicalReasonPreserved).toBe(true);
      expect(finalSummaryWithRollback.withdrawnTimestampsMatch).toBe(true);
      expect(finalSummaryWithRollback.secondWithdrawalIdempotent).toBe(true);
      expect(finalSummaryWithRollback.noSecondWithdrawalEvent).toBe(true);
      expect(finalSummaryWithRollback.componentStillExists).toBe(true);
      expect(finalSummaryWithRollback.noDeleteOccurred).toBe(true);
      expect(finalSummaryWithRollback.remoteDbAllowed).toBe(false);
      expect(finalSummaryWithRollback.rolledBack).toBe(true);
      expect(finalSummaryWithRollback.fixtureAbsentAfterRollback).toBe(true);

      console.info(JSON.stringify(finalSummaryWithRollback, null, 2));
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
