import "server-only";

import postgres, { type JSONValue, type Sql } from "postgres";
import { z } from "zod";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  PROVIDER_PRODUCT_VARIANT_RESOLUTION_STATUSES,
  type ProviderProductVariantResolution,
  type ProviderProductVariantResolutionRepository,
} from "./provider-product-variant-types";

export const ProviderProductMotorVariantCandidateSchema = z.object({
  kv: z.number().int().positive().nullable(),
  batteryCells: z.number().int().positive().nullable(),
  motorSize: z.string().nullable(),
});

export type ProviderProductVariantResolutionRow = {
  provider_product_id: string;
  status: ProviderProductVariantResolution["status"];
  detected_candidates: unknown;
  resolved_variant_id: string | null;
  resolved_candidate: unknown | null;
  source_snapshot_id: string | null;
  analyzer_version: string;
  resolution_origin: ProviderProductVariantResolution["resolutionOrigin"];
  updated_at: Date;
};

export function toProviderProductVariantResolution(
  row: ProviderProductVariantResolutionRow,
): ProviderProductVariantResolution {
  return {
    providerProductId: row.provider_product_id,
    status: z.enum(PROVIDER_PRODUCT_VARIANT_RESOLUTION_STATUSES).parse(row.status),
    candidates: z
      .array(ProviderProductMotorVariantCandidateSchema)
      .parse(row.detected_candidates),
    resolvedVariantId: row.resolved_variant_id,
    resolvedCandidate:
      row.resolved_candidate === null
        ? null
        : ProviderProductMotorVariantCandidateSchema.parse(
            row.resolved_candidate,
          ),
    sourceSnapshotId: row.source_snapshot_id,
    analyzerVersion: row.analyzer_version,
    resolutionOrigin: row.resolution_origin,
    updatedAt: row.updated_at,
  };
}

export function createPostgresProviderProductVariantResolutionRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProviderProductVariantResolutionRepository {
  return {
    async saveResolution(input) {
      const rows = await sql.begin(async (transaction) => {
        const candidates = transaction.json(input.candidates as JSONValue);
        const currentRows = (await transaction`
          insert into private.provider_product_variant_resolutions (
            provider_product_id,
            status,
            detected_candidates,
            resolved_variant_id,
            resolved_candidate,
            source_snapshot_id,
            analyzer_version,
            resolution_origin,
            created_at,
            updated_at
          )
          select
            product.id,
            ${input.status},
            ${candidates},
            ${input.resolvedVariantId},
            ${input.resolvedCandidate === null
              ? null
              : transaction.json(input.resolvedCandidate as JSONValue)},
            snapshot.id,
            ${input.analyzerVersion},
            ${input.resolutionOrigin ?? "analyzer"},
            ${input.observedAt},
            ${input.observedAt}
          from private.provider_products product
          join private.provider_product_snapshots snapshot
            on snapshot.id = ${input.sourceSnapshotId}
            and snapshot.provider = product.provider
            and snapshot.external_product_id = product.external_product_id
          where product.id = ${input.providerProductId}
          on conflict (provider_product_id) do update set
            status = excluded.status,
            detected_candidates = excluded.detected_candidates,
            resolved_variant_id = excluded.resolved_variant_id,
            resolved_candidate = excluded.resolved_candidate,
            source_snapshot_id = excluded.source_snapshot_id,
            analyzer_version = excluded.analyzer_version,
            resolution_origin = excluded.resolution_origin,
            updated_at = excluded.updated_at
          returning
            provider_product_id,
            status,
            detected_candidates,
            resolved_variant_id,
            resolved_candidate,
            source_snapshot_id,
            analyzer_version,
            resolution_origin,
            updated_at
        `) as ProviderProductVariantResolutionRow[];

        if (currentRows[0]) {
          await transaction`
            insert into private.provider_product_variant_resolution_events (
              provider_product_id,
              status,
              detected_candidates,
              resolved_variant_id,
              resolved_candidate,
              source_snapshot_id,
              analyzer_version,
              resolution_origin,
              created_at
            ) values (
              ${input.providerProductId},
              ${input.status},
              ${candidates},
              ${input.resolvedVariantId},
              ${input.resolvedCandidate === null
                ? null
                : transaction.json(input.resolvedCandidate as JSONValue)},
              ${input.sourceSnapshotId},
              ${input.analyzerVersion},
              ${input.resolutionOrigin ?? "analyzer"},
              ${input.observedAt}
            )
            on conflict do nothing
          `;
        }

        return currentRows;
      });
      const row = rows[0];
      if (!row) {
        throw new Error("Persistance de la résolution de variante impossible.");
      }
      return toProviderProductVariantResolution(row);
    },

    async getResolution(providerProductId) {
      const rows = (await sql`
        select
          provider_product_id,
          status,
          detected_candidates,
          resolved_variant_id,
          resolved_candidate,
          source_snapshot_id,
          analyzer_version,
          resolution_origin,
          updated_at
        from private.provider_product_variant_resolutions
        where provider_product_id = ${providerProductId}
        limit 1
      `) as ProviderProductVariantResolutionRow[];
      return rows[0] ? toProviderProductVariantResolution(rows[0]) : null;
    },
  };
}
