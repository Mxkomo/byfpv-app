// Data fix 2026-10-04 (docs/catalog-source-discrepancies-audit-2026-10-04.md):
// aligns the PUBLIC fiche and its PRIVATE structured spec source for three
// components, so that a republication from /review cannot bring the old
// values back.
//
//   holybro-kakute-h7-v1-5-h743      gyro MPU6000 → ICM42688P
//   speedybee-master-5-v2            max_prop_size_inches 5 → 5.1
//   walksnail-avatar-hd-mini-vtx-v3  vtx_weight_grams → null (ambiguous,
//                                    see the audit); private source also
//                                    gets antenna_connector "U.FL", already
//                                    public since session-fix-…-2026-09-19
//
// The private source goes through the real service
// (saveProviderProductStructuredSpecSource: Zod schema, extraction row,
// revision + 1, event), with createdBy "review-manual-data-fix-2026-10-04"
// (a review-manual-* source is never overwritten by ingestion).
//
//   node --conditions=react-server --import tsx scripts/fix-catalog-structured-sources-2026-10-04.ts            # dry run
//   … --apply-local                                   # writes the LOCAL database
//   … --emit-cloud-sql scripts/<file>.sql             # cloud script (not applied)
//
// Every write is guarded on the old values; replaying is a no-op.

import { writeFile } from "node:fs/promises";
import postgres from "postgres";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../src/server/product-spec-extraction/product-spec-extractor";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { createPostgresProviderProductStructuredSpecSourceRepository } from "../src/server/provider-product-structured-spec-source/postgres-provider-product-structured-spec-source-repository";
import { saveProviderProductStructuredSpecSource } from "../src/server/provider-product-structured-spec-source/provider-product-structured-spec-source";
import { getProviderProductStructuredSpecSourceDefinition } from "../src/server/provider-product-structured-spec-source/provider-product-structured-spec-source-registry";
import type { ProviderProductStructuredSpecSourceCategory } from "../src/server/provider-product-structured-spec-source/provider-product-structured-spec-source-types";

const CREATED_BY = "review-manual-data-fix-2026-10-04";

type Fix = {
  slug: string;
  category: ProviderProductStructuredSpecSourceCategory;
  // field → [old value, new value]; applied to both public and private specs
  // where the key exists.
  changes: Record<string, [unknown, unknown]>;
  // Private-only alignment with an earlier public fix: [old, new].
  privateOnly?: Record<string, [unknown, unknown]>;
};

const FIXES: Fix[] = [
  { slug: "holybro-kakute-h7-v1-5-h743", category: "flight-controller", changes: { gyro: ["MPU6000", "ICM42688P"] } },
  {
    slug: "speedybee-master-5-v2",
    category: "frame",
    changes: { max_prop_size_inches: [5, 5.1] },
    // Required by the frame schema since 00eb44d; the stored source predates
    // it and no longer parses. Same value as the public fiche.
    privateOnly: { digital_vtx_mount_patterns_mm: [null, null] },
  },
  {
    slug: "walksnail-avatar-hd-mini-vtx-v3",
    category: "video-transmitter",
    // public 13.4 (session fix 2026-09-19), private 6.8 (AliExpress source)
    changes: { vtx_weight_grams: ["any", null] },
    // antenna_connector: public since session-fix-walksnail-…-2026-09-19.
    // power_source: key added to the schema after the source was stored;
    // public value is null ("non tranché", session-fix-vtx-power-source-2026-09-19).
    privateOnly: { antenna_connector: [null, "U.FL"], power_source: [null, null] },
  },
];

function same(a: unknown, b: unknown) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function sqlLiteral(value: unknown) {
  return `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;
}

function guard(column: string, key: string, old: unknown) {
  if (old === "any") return `true`;
  if (old === null) return `coalesce(${column} -> '${key}', 'null'::jsonb) = 'null'::jsonb`;
  return `(${column} -> '${key}') is not distinct from ${old === null ? "'null'::jsonb" : sqlLiteral(old)}`;
}

async function main() {
  const apply = process.argv.includes("--apply-local");
  const emitIndex = process.argv.indexOf("--emit-cloud-sql");
  const emitPath = emitIndex >= 0 ? process.argv[emitIndex + 1] : null;
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");

  const sql = postgres(config.databaseUrl, { max: 1 });
  const repository = createPostgresProviderProductStructuredSpecSourceRepository({ config, sql });
  const cloud: string[] = [];

  try {
    for (const fix of FIXES) {
      const [row] = await sql<
        Array<{ component_id: string; specs: Record<string, unknown>; provider_product_id: string; external_product_id: string; provider: string }>
      >`
        select c.id as component_id, c.specifications as specs, p.id as provider_product_id,
               p.external_product_id, p.provider
        from public.components c
        join private.provider_product_publications pub on pub.public_component_id = c.id
        join private.provider_products p on p.id = pub.provider_product_id
        where c.slug = ${fix.slug}
      `;
      if (!row) throw new Error(`${fix.slug}: no publication`);

      // Read raw: the repository refuses sources that no longer parse.
      const [sourceRow] = await sql<
        Array<{ revision: number; specs: Record<string, unknown>; source_snapshot_id: string | null; frame_configuration_resolution_event_id: string | null; created_by: string | null }>
      >`
        select revision, specs, source_snapshot_id, frame_configuration_resolution_event_id, created_by
        from private.provider_product_structured_spec_sources
        where provider_product_id = ${row.provider_product_id} and category = ${fix.category}
      `;
      if (!sourceRow) throw new Error(`${fix.slug}: no structured spec source`);
      const source = {
        revision: sourceRow.revision,
        specs: sourceRow.specs,
        sourceSnapshotId: sourceRow.source_snapshot_id,
        frameConfigurationResolutionEventId: sourceRow.frame_configuration_resolution_event_id,
        createdBy: sourceRow.created_by,
      };

      const publicSpecs = { ...row.specs };
      const privateSpecs = { ...(source.specs as Record<string, unknown>) };
      const problems: string[] = [];

      for (const [key, [oldValue, newValue]] of Object.entries(fix.changes)) {
        for (const [label, specs] of [["public", publicSpecs], ["private", privateSpecs]] as const) {
          if (!(key in specs)) continue;
          if (oldValue !== "any" && !same(specs[key], oldValue) && !same(specs[key], newValue)) {
            problems.push(`${label}.${key} = ${JSON.stringify(specs[key])}, expected ${JSON.stringify(oldValue)}`);
          }
          specs[key] = newValue;
        }
      }
      for (const [key, [oldValue, newValue]] of Object.entries(fix.privateOnly ?? {})) {
        if (!same(privateSpecs[key], oldValue) && !same(privateSpecs[key], newValue)) {
          problems.push(`private.${key} = ${JSON.stringify(privateSpecs[key])}, expected ${JSON.stringify(oldValue)}`);
        }
        privateSpecs[key] = newValue;
      }
      if (problems.length) throw new Error(`${fix.slug}: unexpected current values: ${problems.join("; ")}`);

      const definition = getProviderProductStructuredSpecSourceDefinition(fix.category);
      const parsed = definition.schema.safeParse(privateSpecs);
      if (!parsed.success) throw new Error(`${fix.slug}: private draft invalid: ${parsed.error.message}`);
      const extractionSpecs = definition.toExtractionSpecs(parsed.data as never);

      console.log(`${fix.slug} (revision ${source.revision}, createdBy ${source.createdBy ?? "null"})`);
      for (const key of new Set([...Object.keys(fix.changes), ...Object.keys(fix.privateOnly ?? {})])) {
        console.log(
          `  ${key}: public ${JSON.stringify(row.specs[key])} → ${JSON.stringify(publicSpecs[key])}; ` +
            `private ${JSON.stringify((source.specs as Record<string, unknown>)[key])} → ${JSON.stringify(privateSpecs[key])}`,
        );
      }

      if (apply) {
        await sql.begin(async (transaction) => {
          await transaction`
            update public.components set specifications = ${transaction.json(publicSpecs as never)}, updated_at = now()
            where id = ${row.component_id}
          `;
        });
        const result = await saveProviderProductStructuredSpecSource({
          repository,
          input: {
            providerProductId: row.provider_product_id,
            category: fix.category,
            draft: privateSpecs,
            createdBy: CREATED_BY,
            sourceSnapshotId: source.sourceSnapshotId,
            ...(source.frameConfigurationResolutionEventId === undefined
              ? {}
              : { frameConfigurationResolutionEventId: source.frameConfigurationResolutionEventId }),
          },
        });
        console.log(`  applied locally: private revision ${result.source.revision}, changed=${result.changed}`);
      }

      // Cloud SQL: same payloads, natural keys (slug, provider + external id),
      // guarded on the old values.
      const publicGuards = Object.entries(fix.changes)
        .filter(([key]) => key in row.specs)
        .map(([key, [oldValue]]) => guard("specifications", key, oldValue));
      // The cloud source must be the same as the local one apart from the
      // patched keys, so that writing the full payload is equivalent.
      const patchedKeys = [...Object.keys(fix.changes), ...Object.keys(fix.privateOnly ?? {})];
      const untouched = Object.fromEntries(
        Object.entries(source.specs as Record<string, unknown>).filter(([key]) => !patchedKeys.includes(key)),
      );
      const privateGuards = [
        `(s.specs - array[${patchedKeys.map((key) => `'${key}'`).join(", ")}]::text[]) = ${sqlLiteral(untouched)}`,
        ...Object.entries(fix.changes).filter(([key]) => key in (source.specs as object)).map(([key, [oldValue]]) => guard("s.specs", key, oldValue)),
        ...Object.entries(fix.privateOnly ?? {}).map(([key, [oldValue]]) => guard("s.specs", key, oldValue)),
      ];
      const publicSet = Object.entries(fix.changes)
        .filter(([key]) => key in row.specs)
        .reduce((expression, [key, [, newValue]]) => `jsonb_set(${expression}, '{${key}}', ${newValue === null ? "'null'::jsonb" : sqlLiteral(newValue)})`, "specifications");

      cloud.push(`-- ${fix.slug}
update public.components
set specifications = ${publicSet}, updated_at = now()
where slug = '${fix.slug}'
  and ${publicGuards.join("\n  and ")};

with source as (
  select s.id, s.provider_product_id, s.category, s.source_version, s.source_snapshot_id,
         s.frame_configuration_resolution_event_id
  from private.provider_product_structured_spec_sources s
  join private.provider_products p on p.id = s.provider_product_id
  where p.provider = '${row.provider}' and p.external_product_id = '${row.external_product_id}'
    and s.category = '${fix.category}'
    and ${privateGuards.join("\n    and ")}
  for update of s
), extraction as (
  insert into private.provider_product_spec_extractions
    (provider_product_id, extractor_version, extraction_origin, category, specs, extracted_at, created_at, updated_at)
  select provider_product_id, '${FPV_PRODUCT_SPEC_EXTRACTOR_VERSION}', 'structured-source', category,
         ${sqlLiteral(extractionSpecs)}, now(), now(), now()
  from source
  returning id, provider_product_id
), updated as (
  update private.provider_product_structured_spec_sources s
  set revision = s.revision + 1,
      current_extraction_id = extraction.id,
      specs = ${sqlLiteral(parsed.data)},
      created_by = '${CREATED_BY}',
      updated_at = now()
  from extraction
  where s.provider_product_id = extraction.provider_product_id and s.category = '${fix.category}'
  returning s.id, s.provider_product_id, s.revision, s.source_version, s.source_snapshot_id,
            s.frame_configuration_resolution_event_id, extraction.id as extraction_id
)
insert into private.provider_product_structured_spec_source_events
  (provider_product_id, structured_spec_source_id, extraction_id, source_snapshot_id,
   frame_configuration_resolution_event_id, category, source_version, revision, specs, created_by, created_at)
select provider_product_id, id, extraction_id, source_snapshot_id, frame_configuration_resolution_event_id,
       '${fix.category}', source_version, revision, ${sqlLiteral(parsed.data)}, '${CREATED_BY}', now()
from updated;
`);
    }

    if (emitPath) {
      await writeFile(
        emitPath,
        `-- Cloud data fix, 2026-10-04 — NOT APPLIED. Generated by
-- scripts/fix-catalog-structured-sources-2026-10-04.ts from the same payloads
-- applied to the local database (public fiche + private structured spec source).
-- Supersedes the public-only script session-fix-kakute-h7-gyro-master5-props-2026-10-04.sql
-- and the proposal proposal-walksnail-mini-vtx-v3-weight-null-2026-10-04.sql.
-- Sources and reasoning: docs/catalog-source-discrepancies-audit-2026-10-04.md.
-- Each statement is guarded on the old values (replaying is a no-op). The
-- private part assumes the cloud private tables carry the same AliExpress
-- provider products; a statement that matches nothing does nothing.

begin;

${cloud.join("\n")}
commit;
`,
      );
      console.log(`cloud SQL written to ${emitPath}`);
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
