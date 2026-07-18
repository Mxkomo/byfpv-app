import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { changeProviderProductPublication } from "../provider-product-publication/provider-product-publication";
import { createPostgresProviderProductPublicationTransactionRepository } from "../provider-product-publication/postgres-provider-product-publication-repository";
import {
  ComponentPublicationWithdrawalError,
  toSafeComponentPublicationWithdrawalRepositoryError,
} from "./component-publication-withdrawal-errors";
import {
  parseComponentPublicationWithdrawalEventReason,
} from "./component-publication-withdrawal-note";
import type {
  ComponentPublicationWithdrawalRepository,
  ComponentPublicationWithdrawalTransaction,
} from "./component-publication-withdrawal-types";
import {
  assertComponentWithdrawalUpdatedComponentRow,
  toComponentWithdrawalComponentFromPostgresRow,
  toComponentWithdrawalPublicationFromPostgresRow,
  type ComponentPublicationWithdrawalComponentRow,
  type ComponentPublicationWithdrawalPublicationRow,
} from "./postgres-component-publication-withdrawal-mappers";

function createTransactionContext(
  transaction: TransactionSql,
): ComponentPublicationWithdrawalTransaction {
  const publicationRepository =
    createPostgresProviderProductPublicationTransactionRepository({
      transaction,
    });

  return {
    publicationRepository,
    async lockProviderProductForWithdrawal(input) {
      try {
        const rows = (await transaction`
          select id
          from private.provider_products
          where id = ${input.providerProductId}
          for update
        `) as Array<{ id: string }>;

        return rows.length === 1;
      } catch (error) {
        throw toSafeComponentPublicationWithdrawalRepositoryError(
          error,
          "Verrouillage du produit fournisseur impossible.",
        );
      }
    },
    async getPublicationByProviderProductId(input) {
      try {
        const rows = (await transaction`
          select
            id,
            provider_product_id,
            public_component_id,
            publication_status,
            created_at,
            updated_at,
            published_at,
            withdrawn_at
          from private.provider_product_publications
          where provider_product_id = ${input.providerProductId}
          for update
        `) as ComponentPublicationWithdrawalPublicationRow[];

        return rows[0]
          ? toComponentWithdrawalPublicationFromPostgresRow(rows[0])
          : null;
      } catch (error) {
        throw toSafeComponentPublicationWithdrawalRepositoryError(
          error,
          "Lecture de la publication fournisseur impossible.",
        );
      }
    },
    async getPublicComponentForWithdrawal(input) {
      try {
        const rows = (await transaction`
          select
            component.id,
            category.slug as category_slug,
            component.catalog_status,
            component.withdrawn_at
          from public.components component
          join public.component_categories category
            on category.id = component.category_id
          where component.id = ${input.publicComponentId}
          for update of component
        `) as ComponentPublicationWithdrawalComponentRow[];

        return rows[0] ? toComponentWithdrawalComponentFromPostgresRow(rows[0]) : null;
      } catch (error) {
        throw toSafeComponentPublicationWithdrawalRepositoryError(
          error,
          "Lecture du composant public impossible.",
        );
      }
    },
    async markPublicComponentWithdrawn(input) {
      try {
        const rows = (await transaction`
          update public.components
          set
            catalog_status = 'withdrawn',
            withdrawn_at = ${input.withdrawnAt}
          where id = ${input.publicComponentId}
            and catalog_status = 'active'
            and withdrawn_at is null
          returning
            id,
            (
              select slug
              from public.component_categories
              where id = public.components.category_id
            ) as category_slug,
            catalog_status,
            withdrawn_at
        `) as ComponentPublicationWithdrawalComponentRow[];

        return assertComponentWithdrawalUpdatedComponentRow(rows[0]);
      } catch (error) {
        throw toSafeComponentPublicationWithdrawalRepositoryError(
          error,
          "Retrait du composant public impossible.",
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
            and next_status = 'withdrawn'
          order by created_at desc, id desc
          limit 2
        `) as Array<{ note: string | null }>;

        if (rows.length > 1) {
          throw new ComponentPublicationWithdrawalError(
            "invalid-publication-state",
            "Historique de retrait incohérent.",
          );
        }

        return rows[0]
          ? parseComponentPublicationWithdrawalEventReason(rows[0].note)
          : null;
      } catch (error) {
        throw toSafeComponentPublicationWithdrawalRepositoryError(
          error,
          "Lecture de l'événement de retrait impossible.",
        );
      }
    },
    async withdrawProviderProductPublication(input) {
      try {
        return await changeProviderProductPublication({
          repository: publicationRepository,
          providerProductId: input.providerProductId,
          nextStatus: "withdrawn",
          note: input.note,
          clock: { now: () => input.withdrawnAt },
        });
      } catch (error) {
        if (error instanceof ComponentPublicationWithdrawalError) {
          throw error;
        }

        throw new ComponentPublicationWithdrawalError(
          "publication-foundation-failed",
          "Retrait de publication impossible.",
        );
      }
    },
  };
}

export function createPostgresComponentPublicationWithdrawalRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ComponentPublicationWithdrawalRepository {
  return {
    async withTransaction(operation) {
      try {
        return (await sql.begin(async (transaction) =>
          operation(createTransactionContext(transaction)),
        )) as Awaited<ReturnType<typeof operation>>;
      } catch (error) {
        if (error instanceof ComponentPublicationWithdrawalError) {
          throw error;
        }

        throw new ComponentPublicationWithdrawalError(
          "repository-error",
          "Transaction de retrait impossible.",
        );
      }
    },
  };
}

export function createPostgresComponentPublicationWithdrawalTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): ComponentPublicationWithdrawalRepository {
  return {
    async withTransaction(operation) {
      try {
        return await operation(createTransactionContext(transaction));
      } catch (error) {
        if (error instanceof ComponentPublicationWithdrawalError) {
          throw error;
        }

        throw new ComponentPublicationWithdrawalError(
          "repository-error",
          "Transaction de retrait impossible.",
        );
      }
    },
  };
}
