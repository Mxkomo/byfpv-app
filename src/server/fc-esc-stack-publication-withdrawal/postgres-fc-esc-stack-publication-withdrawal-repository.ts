import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import {
  parseComponentPublicationWithdrawalEventReason,
} from "../component-publication-withdrawal";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  FcEscStackPublicationWithdrawalError,
  toSafeFcEscStackPublicationWithdrawalError,
} from "./fc-esc-stack-publication-withdrawal-errors";
import type {
  FcEscStackPublicationWithdrawalBundleRow,
  FcEscStackPublicationWithdrawalEventRow,
  FcEscStackPublicationWithdrawalPublicationRow,
  FcEscStackPublicationWithdrawalRepository,
  FcEscStackPublicationWithdrawalTransaction,
} from "./fc-esc-stack-publication-withdrawal-types";
import {
  assertFcEscStackWithdrawalUpdatedBundleRow,
  toFcEscStackWithdrawalBundleFromPostgresRow,
  toFcEscStackWithdrawalEventNoteFromPostgresRow,
  toFcEscStackWithdrawalPublicationFromPostgresRow,
  toFcEscStackWithdrawalTransitionResult,
} from "./postgres-fc-esc-stack-publication-withdrawal-mappers";

function createTransactionContext(
  transaction: TransactionSql,
): FcEscStackPublicationWithdrawalTransaction {
  return {
    async lockProviderProductForWithdrawal(input) {
      try {
        const rows = (await transaction`
          select id
          from private.provider_products
          where id = ${input.providerProductId}
          for update
        `) as Array<{ id: unknown }>;

        if (rows.length === 0) {
          return false;
        }

        if (
          rows.length !== 1 ||
          typeof rows[0]?.id !== "string" ||
          !rows[0].id.trim()
        ) {
          throw new FcEscStackPublicationWithdrawalError(
            "invalid-database-data",
            "Données PostgreSQL du produit fournisseur incohérentes.",
          );
        }

        return true;
      } catch (error) {
        throw toSafeFcEscStackPublicationWithdrawalError(error);
      }
    },

    async getPublicationByProviderProductId(input) {
      try {
        const rows = (await transaction`
          select
            id,
            provider_product_id,
            public_component_id,
            public_bundle_id,
            publication_status,
            published_at,
            withdrawn_at
          from private.provider_product_publications
          where provider_product_id = ${input.providerProductId}
          for update
        `) as FcEscStackPublicationWithdrawalPublicationRow[];

        if (!rows[0]) {
          return null;
        }

        const publication =
          toFcEscStackWithdrawalPublicationFromPostgresRow(rows[0]);

        if (publication.providerProductId !== input.providerProductId) {
          throw new FcEscStackPublicationWithdrawalError(
            "invalid-database-data",
            "Cible PostgreSQL de publication de stack incohérente.",
          );
        }

        return publication;
      } catch (error) {
        throw toSafeFcEscStackPublicationWithdrawalError(error);
      }
    },

    async getPublicBundleForWithdrawal(input) {
      try {
        const rows = (await transaction`
          select
            id,
            bundle_type,
            catalog_status,
            withdrawn_at
          from public.component_bundles
          where id = ${input.publicBundleId}
          for update
        `) as FcEscStackPublicationWithdrawalBundleRow[];

        if (!rows[0]) {
          return null;
        }

        const bundle = toFcEscStackWithdrawalBundleFromPostgresRow(rows[0]);

        if (bundle.id !== input.publicBundleId) {
          throw new FcEscStackPublicationWithdrawalError(
            "invalid-database-data",
            "Cible PostgreSQL de stack publique incohérente.",
          );
        }

        return bundle;
      } catch (error) {
        throw toSafeFcEscStackPublicationWithdrawalError(error);
      }
    },

    async markPublicBundleWithdrawn(input) {
      try {
        const rows = (await transaction`
          update public.component_bundles
          set
            catalog_status = ${"withdrawn"},
            withdrawn_at = ${input.withdrawnAt},
            updated_at = ${input.withdrawnAt}
          where id = ${input.publicBundleId}
            and bundle_type = ${"fc-esc-stack"}
            and catalog_status = ${"active"}
            and withdrawn_at is null
          returning
            id,
            bundle_type,
            catalog_status,
            withdrawn_at
        `) as FcEscStackPublicationWithdrawalBundleRow[];

        return assertFcEscStackWithdrawalUpdatedBundleRow(rows[0]);
      } catch (error) {
        throw toSafeFcEscStackPublicationWithdrawalError(error);
      }
    },

    async withdrawProviderProductPublication(input) {
      try {
        const rows = (await transaction`
          update private.provider_product_publications
          set
            public_component_id = ${null},
            public_bundle_id = ${input.publicBundleId},
            publication_status = ${"withdrawn"},
            updated_at = ${input.withdrawnAt},
            withdrawn_at = ${input.withdrawnAt}
          where id = ${input.publicationId}
            and provider_product_id = ${input.providerProductId}
            and publication_status = ${"published"}
            and public_component_id is null
            and public_bundle_id = ${input.publicBundleId}
            and withdrawn_at is null
          returning
            id,
            provider_product_id,
            public_component_id,
            public_bundle_id,
            publication_status,
            published_at,
            withdrawn_at
        `) as FcEscStackPublicationWithdrawalPublicationRow[];
        const changedPublication = rows[0];

        if (!changedPublication) {
          throw new FcEscStackPublicationWithdrawalError(
            "publication-foundation-failed",
            "Transition de publication de la stack impossible.",
          );
        }

        const eventRows = (await transaction`
          insert into private.provider_product_publication_events (
            publication_id,
            provider_product_id,
            previous_status,
            next_status,
            previous_public_component_id,
            previous_public_bundle_id,
            next_public_component_id,
            next_public_bundle_id,
            note,
            created_at
          )
          values (
            ${input.publicationId},
            ${input.providerProductId},
            ${"published"},
            ${"withdrawn"},
            ${null},
            ${input.publicBundleId},
            ${null},
            ${input.publicBundleId},
            ${input.note},
            ${input.withdrawnAt}
          )
          returning id
        `) as Array<{ id: unknown }>;

        return toFcEscStackWithdrawalTransitionResult({
          row: changedPublication,
          eventId: eventRows[0]?.id,
          expectedProviderProductId: input.providerProductId,
          expectedPublicationId: input.publicationId,
          expectedPublicBundleId: input.publicBundleId,
          expectedWithdrawnAt: input.withdrawnAt,
        });
      } catch (error) {
        if (error instanceof FcEscStackPublicationWithdrawalError) {
          throw error;
        }

        throw new FcEscStackPublicationWithdrawalError(
          "publication-foundation-failed",
          "Retrait de la publication de la stack impossible.",
        );
      }
    },

    async getWithdrawalEventReason(input) {
      try {
        const rows = (await transaction`
          select note
          from private.provider_product_publication_events
          where publication_id = ${input.publicationId}
            and provider_product_id = ${input.providerProductId}
            and previous_status = ${"published"}
            and next_status = ${"withdrawn"}
            and previous_public_component_id is null
            and previous_public_bundle_id = ${input.publicBundleId}
            and next_public_component_id is null
            and next_public_bundle_id = ${input.publicBundleId}
          order by created_at desc, id desc
          limit 2
        `) as FcEscStackPublicationWithdrawalEventRow[];

        if (rows.length > 1) {
          throw new FcEscStackPublicationWithdrawalError(
            "invalid-publication-state",
            "Historique de retrait de la stack incohérent.",
          );
        }

        if (!rows[0]) {
          return null;
        }

        const note =
          toFcEscStackWithdrawalEventNoteFromPostgresRow(rows[0]);

        try {
          return parseComponentPublicationWithdrawalEventReason(note);
        } catch {
          throw new FcEscStackPublicationWithdrawalError(
            "invalid-database-data",
            "Note d'événement de retrait de stack incohérente.",
          );
        }
      } catch (error) {
        throw toSafeFcEscStackPublicationWithdrawalError(error);
      }
    },
  };
}

export function createPostgresFcEscStackPublicationWithdrawalRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: Readonly<{
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}>): FcEscStackPublicationWithdrawalRepository {
  return {
    async withTransaction(operation) {
      try {
        return (await sql.begin((transaction) =>
          operation(createTransactionContext(transaction)),
        )) as Awaited<ReturnType<typeof operation>>;
      } catch (error) {
        throw toSafeFcEscStackPublicationWithdrawalError(error);
      }
    },
  };
}

export function createPostgresFcEscStackPublicationWithdrawalTransactionRepository({
  transaction,
}: Readonly<{
  transaction: TransactionSql;
}>): FcEscStackPublicationWithdrawalRepository {
  return {
    async withTransaction(operation) {
      try {
        return await operation(createTransactionContext(transaction));
      } catch (error) {
        throw toSafeFcEscStackPublicationWithdrawalError(error);
      }
    },
  };
}
