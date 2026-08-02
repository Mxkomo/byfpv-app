import { randomUUID } from "node:crypto";
import postgres, { type Sql } from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock(
  "server-only",
  () => ({}),
  // @ts-expect-error Vitest accepte les modules virtuels à l’exécution.
  { virtual: true },
);

import {
  FRAME_REPUBLICATION_CREATED_BY,
  republishProviderProductFramePublication,
} from "./frame-republication";
import { createPostgresFrameRepublicationRepository } from "./postgres-frame-republication-repository";

for (const path of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path);
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "";
    if (code !== "ENOENT") throw error;
  }
}

const databaseUrl = process.env.DATABASE_URL;
const isLocalDatabase = (() => {
  if (!databaseUrl) return false;
  try {
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(
      new URL(databaseUrl).hostname,
    );
  } catch {
    return false;
  }
})();
const describeLocal =
  isLocalDatabase && process.env.RUN_POSTGRES_INTEGRATION_TESTS === "1"
    ? describe
    : describe.skip;

const ids = {
  run: randomUUID(),
  snapshot: randomUUID(),
  product: randomUUID(),
  resolutionEvent: randomUUID(),
  extraction: randomUUID(),
  source: randomUUID(),
  sourceEvent: randomUUID(),
  component: randomUUID(),
  publication: randomUUID(),
};
const fixtureToken = randomUUID();
const oldSlug = `frame-republication-${fixtureToken}-old`;
const newSlug = `frame-republication-${fixtureToken}-new`;
const now = new Date("2026-08-02T20:00:00.000Z");
const frameSpecifications = {
  frame_format: "squashed-x",
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16", "19x19"],
  stack_mount_patterns_mm: ["30.5x30.5"],
  camera_widths_mm: [20],
  frame_weight_grams: 165.1,
};
const extractionSpecifications = {
  frameFormat: { value: "squashed-x", evidence: "fixture", confidence: "high" },
  wheelbaseMm: { value: 225, evidence: "fixture", confidence: "high" },
  supportedPropSizeIn: { value: 5, evidence: "fixture", confidence: "high" },
  motorMountPatternsMm: {
    value: ["16x16", "19x19"], evidence: "fixture", confidence: "high",
  },
  stackMountPatternsMm: {
    value: ["30.5x30.5"], evidence: "fixture", confidence: "high",
  },
  cameraWidthsMm: { value: [20], evidence: "fixture", confidence: "high" },
  frameWeightGrams: { value: 165.1, evidence: "fixture", confidence: "high" },
};

let admin: Sql;
let firstConnection: Sql;
let secondConnection: Sql;

function delay(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function cleanup() {
  if (!admin) return;
  await admin.begin(async (transaction) => {
    // The resolution event is append-only in normal application traffic.
    // This session-local setting is restricted to cleanup of UUID-isolated test rows.
    await transaction`set local session_replication_role = replica`;
    await transaction`delete from private.provider_product_publication_events where provider_product_id = ${ids.product}`;
    await transaction`delete from private.provider_product_publications where id = ${ids.publication}`;
    await transaction`delete from private.public_component_identity_events where public_component_id = ${ids.component}`;
    await transaction`delete from public.component_slug_aliases where component_id = ${ids.component}`;
    await transaction`delete from public.components where id = ${ids.component}`;
    await transaction`delete from private.provider_product_structured_spec_source_events where structured_spec_source_id = ${ids.source}`;
    await transaction`delete from private.provider_product_structured_spec_sources where id = ${ids.source}`;
    await transaction`delete from private.provider_product_spec_extractions where id = ${ids.extraction}`;
    await transaction`delete from private.provider_product_frame_configuration_resolutions where provider_product_id = ${ids.product}`;
    await transaction`delete from private.provider_product_frame_configuration_resolution_events where provider_product_id = ${ids.product}`;
    await transaction`delete from private.provider_products where id = ${ids.product}`;
    await transaction`delete from private.provider_product_snapshots where id = ${ids.snapshot}`;
    await transaction`delete from private.provider_ingestion_runs where id = ${ids.run}`;
  });
}

describeLocal.sequential("Frame republication PostgreSQL concurrency", () => {
  beforeAll(async () => {
    admin = postgres(databaseUrl!, { max: 3 });
    firstConnection = postgres(databaseUrl!, { max: 1 });
    secondConnection = postgres(databaseUrl!, { max: 1 });
    await cleanup();
    const categoryRows = await admin`
      select id from public.component_categories where slug = 'frame' limit 1
    `;
    const categoryId = String(categoryRows[0]?.id);
    expect(categoryId).not.toBe("undefined");

    await admin`
      insert into private.provider_ingestion_runs (
        id, provider, source_query, requested_limit, status, started_at, finished_at
      ) values (
        ${ids.run}, 'aliexpress', ${`frame-republication-${fixtureToken}`}, 1,
        'succeeded', ${now}, ${now}
      )
    `;
    await admin`
      insert into private.provider_product_snapshots (
        id, ingestion_run_id, provider, external_product_id, raw_payload,
        payload_hash, fetched_at
      ) values (
        ${ids.snapshot}, ${ids.run}, 'aliexpress', ${fixtureToken}, '{}'::jsonb,
        ${fixtureToken}, ${now}
      )
    `;
    await admin`
      insert into private.provider_products (
        id, provider, external_product_id, title, review_status,
        first_seen_at, last_seen_at, last_ingestion_run_id, last_snapshot_id,
        created_at, updated_at, classification_category,
        classification_confidence, classification_score,
        classification_version, reviewed_category
      ) values (
        ${ids.product}, 'aliexpress', ${fixtureToken},
        'GEPRC Mark5 O4 Pro DC Wide X 5 inch frame', 'approved',
        ${now}, ${now}, ${ids.run}, ${ids.snapshot}, ${now}, ${now},
        'frame', 'high', 90, 'rules-v3', 'frame'
      )
    `;
    await admin`
      insert into private.provider_product_frame_configuration_resolution_events (
        id, provider_product_id, revision, selected_configuration,
        detected_configurations, source_snapshot_id, analyzer_version,
        created_by, created_at
      ) values (
        ${ids.resolutionEvent}, ${ids.product}, 1, 'wide-x',
        '["dc","wide-x"]'::jsonb, ${ids.snapshot},
        'frame-commercial-config-v1', 'integration-test', ${now}
      )
    `;
    await admin`
      insert into private.provider_product_frame_configuration_resolutions (
        provider_product_id, selected_configuration, detected_configurations,
        source_snapshot_id, analyzer_version, revision, created_by,
        created_at, updated_at
      ) values (
        ${ids.product}, 'wide-x', '["dc","wide-x"]'::jsonb,
        ${ids.snapshot}, 'frame-commercial-config-v1', 1,
        'integration-test', ${now}, ${now}
      )
    `;
    await admin`
      insert into private.provider_product_spec_extractions (
        id, provider_product_id, category, extractor_version, specs,
        extracted_at, created_at, updated_at, extraction_origin
      ) values (
        ${ids.extraction}, ${ids.product}, 'frame', 'integration-structured-source',
        ${admin.json(extractionSpecifications)}, ${now}, ${now}, ${now},
        'structured-source'
      )
    `;
    await admin`
      insert into private.provider_product_structured_spec_sources (
        id, provider_product_id, category, source_version, revision,
        current_extraction_id, source_snapshot_id,
        frame_configuration_resolution_event_id, specs, created_by,
        created_at, updated_at
      ) values (
        ${ids.source}, ${ids.product}, 'frame', 'frame-draft-v1', 2,
        ${ids.extraction}, ${ids.snapshot}, ${ids.resolutionEvent},
        ${admin.json(frameSpecifications)}, 'integration-test', ${now}, ${now}
      )
    `;
    await admin`
      insert into private.provider_product_structured_spec_source_events (
        id, provider_product_id, structured_spec_source_id, extraction_id,
        category, source_version, revision, specs, created_by, created_at,
        source_snapshot_id, frame_configuration_resolution_event_id
      ) values (
        ${ids.sourceEvent}, ${ids.product}, ${ids.source}, ${ids.extraction},
        'frame', 'frame-draft-v1', 2, ${admin.json(frameSpecifications)},
        'integration-test', ${now}, ${ids.snapshot}, ${ids.resolutionEvent}
      )
    `;
    await admin`
      insert into public.components (
        id, category_id, brand, model, slug, specifications,
        catalog_status, withdrawn_at, created_at, updated_at
      ) values (
        ${ids.component}, ${categoryId}, 'GEPRC', 'Old Frame', ${oldSlug},
        ${admin.json({ ...frameSpecifications, frame_weight_grams: 165 })},
        'withdrawn', ${now}, ${now}, ${now}
      )
    `;
    await admin`
      insert into private.provider_product_publications (
        id, provider_product_id, public_component_id, publication_status,
        created_at, updated_at, published_at, withdrawn_at,
        structured_spec_source_event_id
      ) values (
        ${ids.publication}, ${ids.product}, ${ids.component}, 'withdrawn',
        ${now}, ${now}, ${now}, ${now}, ${ids.sourceEvent}
      )
    `;
  });

  afterAll(async () => {
    await cleanup();
    await Promise.all([
      firstConnection?.end({ timeout: 5 }),
      secondConnection?.end({ timeout: 5 }),
      admin?.end({ timeout: 5 }),
    ]);
  });

  it("serializes two real transactions into one mutation and one idempotent result", async () => {
    let releaseBlocker!: () => void;
    let blockerReady!: () => void;
    const release = new Promise<void>((resolve) => { releaseBlocker = resolve; });
    const ready = new Promise<void>((resolve) => { blockerReady = resolve; });
    const blocker = admin.begin(async (transaction) => {
      await transaction`select id from private.provider_products where id = ${ids.product} for update`;
      blockerReady();
      await release;
    });
    await ready;

    const request = {
      providerProductId: ids.product,
      expectedPublicationId: ids.publication,
      expectedPublicComponentId: ids.component,
      expectedStructuredSourceRevision: 2,
      expectedSourceSnapshotId: ids.snapshot,
      expectedFrameConfigurationResolutionRevision: 1,
      publicName: "GEPRC Mark5 O4 Pro Wide X",
      publicSlug: newSlug,
      confirmSpecifications: true,
      confirmIdentity: true,
      confirmRepublication: true,
      republishedAt: new Date("2026-08-02T21:00:00.000Z"),
      createdBy: FRAME_REPUBLICATION_CREATED_BY,
    } as const;
    const first = republishProviderProductFramePublication({
      repository: createPostgresFrameRepublicationRepository({
        config: { databaseUrl: databaseUrl! }, sql: firstConnection,
      }),
      input: request,
    });
    const second = republishProviderProductFramePublication({
      repository: createPostgresFrameRepublicationRepository({
        config: { databaseUrl: databaseUrl! }, sql: secondConnection,
      }),
      input: request,
    });

    let settled = false;
    void Promise.all([first, second]).finally(() => { settled = true; });
    await delay(150);
    expect(settled).toBe(false);
    releaseBlocker();
    await blocker;

    const results = await Promise.all([first, second]);
    expect(results.map((result) => result.changed).sort()).toEqual([false, true]);
    expect(new Set(results.map((result) => result.publicationId))).toEqual(
      new Set([ids.publication]),
    );
    expect(new Set(results.map((result) => result.publicComponentId))).toEqual(
      new Set([ids.component]),
    );

    const counts = await admin`
      select
        (select count(*)::integer from private.provider_product_publications
          where provider_product_id = ${ids.product}) as publication_count,
        (select count(*)::integer from public.components
          where id = ${ids.component}) as component_count,
        (select count(*)::integer from private.provider_product_publication_events
          where publication_id = ${ids.publication}
            and previous_status = 'withdrawn'
            and next_status = 'published') as republication_event_count,
        (select count(*)::integer from public.component_slug_aliases
          where component_id = ${ids.component} and alias_slug = ${oldSlug}) as alias_count
    `;
    expect(counts[0]).toMatchObject({
      publication_count: 1,
      component_count: 1,
      republication_event_count: 1,
      alias_count: 1,
    });
  });
});
