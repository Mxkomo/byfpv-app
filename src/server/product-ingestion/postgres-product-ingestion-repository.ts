import "server-only";

import postgres, { type JSONValue, type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "./database-config";
import {
  ProductIngestionError,
  toSafeRepositoryError,
} from "./product-ingestion-errors";
import type {
  PersistedProviderProductReference,
  ProductIngestionRepository,
  ProductIngestionRun,
} from "./product-ingestion-types";

type RunRow = {
  id: string;
  provider: "aliexpress";
  source_query: string;
  requested_limit: number;
  status: "running";
  started_at: Date;
};

function toRun(row: RunRow): ProductIngestionRun {
  return {
    id: row.id,
    provider: row.provider,
    sourceQuery: row.source_query,
    requestedLimit: row.requested_limit,
    status: row.status,
    startedAt: row.started_at,
  };
}

function getRequiredReturnedId(
  rows: Array<{ id: string }>,
  message: string,
) {
  const id = rows[0]?.id;

  if (!id) {
    throw new ProductIngestionError("repository-error", message);
  }

  return id;
}

export function createPostgresProductIngestionRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProductIngestionRepository {
  return {
    async createRun(input) {
      try {
        const rows = (await sql`
          insert into private.provider_ingestion_runs (
            provider,
            source_query,
            requested_limit,
            status,
            started_at
          )
          values (
            ${input.provider},
            ${input.sourceQuery},
            ${input.requestedLimit},
            'running',
            ${input.startedAt}
          )
          returning id, provider, source_query, requested_limit, status, started_at
        `) as RunRow[];

        if (!rows[0]) {
          throw new ProductIngestionError(
            "repository-error",
            "Création du run d’ingestion impossible.",
          );
        }

        return toRun(rows[0]);
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          "Création du run d’ingestion impossible.",
        );
      }
    },

    async persistRecords({ runId, records, seenAt }) {
      try {
        const persistedProducts = await sql.begin(async (transaction) => {
          const references: PersistedProviderProductReference[] = [];

          for (const record of records) {
            const snapshotRows = (await transaction`
              insert into private.provider_product_snapshots (
                ingestion_run_id,
                provider,
                external_product_id,
                raw_payload,
                payload_hash,
                fetched_at
              )
              values (
                ${runId},
                ${record.snapshot.provider},
                ${record.snapshot.externalProductId},
                ${transaction.json(record.snapshot.rawPayload as JSONValue)},
                ${record.snapshot.payloadHash},
                ${record.snapshot.fetchedAt}
              )
              returning id
            `) as Array<{ id: string }>;
            const snapshotId = getRequiredReturnedId(
              snapshotRows,
              "Création du snapshot fournisseur impossible.",
            );

            const productRows = (await transaction`
              insert into private.provider_products (
                provider,
                external_product_id,
                title,
                image_url,
                product_url,
                affiliate_url,
                price_amount,
                price_currency,
                first_seen_at,
                last_seen_at,
                last_ingestion_run_id,
                last_snapshot_id,
                created_at,
                updated_at
              )
              values (
                ${record.normalized.provider},
                ${record.normalized.externalProductId},
                ${record.normalized.title},
                ${record.normalized.imageUrl},
                ${record.normalized.productUrl},
                ${record.normalized.affiliateUrl},
                ${record.normalized.priceAmount},
                ${record.normalized.priceCurrency},
                ${seenAt},
                ${seenAt},
                ${runId},
                ${snapshotId},
                ${seenAt},
                ${seenAt}
              )
              on conflict (provider, external_product_id)
              do update set
                title = excluded.title,
                image_url = excluded.image_url,
                product_url = excluded.product_url,
                affiliate_url = excluded.affiliate_url,
                price_amount = excluded.price_amount,
                price_currency = excluded.price_currency,
                last_seen_at = excluded.last_seen_at,
                last_ingestion_run_id = excluded.last_ingestion_run_id,
                last_snapshot_id = excluded.last_snapshot_id,
                updated_at = excluded.updated_at
              returning id
            `) as Array<{ id: string }>;
            const providerProductId = getRequiredReturnedId(
              productRows,
              "Persistance du produit fournisseur impossible.",
            );

            references.push({
              providerProductId,
              externalProductId: record.normalized.externalProductId,
              sourceSnapshotId: snapshotId,
            });
          }

          return references;
        });

        return { storedCount: records.length, persistedProducts };
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          "Persistance des produits fournisseur impossible.",
        );
      }
    },

    async completeRun(input) {
      try {
        await sql`
          update private.provider_ingestion_runs
          set
            status = ${input.status},
            finished_at = ${input.finishedAt},
            fetched_count = ${input.fetchedCount},
            stored_count = ${input.storedCount},
            error_count = ${input.errorCount}
          where id = ${input.runId}
        `;
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          "Finalisation du run d’ingestion impossible.",
        );
      }
    },

    async failRun(input) {
      try {
        await sql`
          update private.provider_ingestion_runs
          set
            status = 'failed',
            finished_at = ${input.finishedAt},
            fetched_count = ${input.fetchedCount},
            stored_count = ${input.storedCount},
            error_count = ${input.errorCount},
            safe_error_code = ${input.safeErrorCode},
            safe_error_message = ${input.safeErrorMessage}
          where id = ${input.runId}
        `;
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          "Journalisation de l’échec du run impossible.",
        );
      }
    },
  };
}
