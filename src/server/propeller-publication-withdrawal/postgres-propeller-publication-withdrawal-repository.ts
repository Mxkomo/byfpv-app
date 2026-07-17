import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import { isBuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { isPublicComponentCatalogStatus } from "../../features/catalog/component-catalog-status";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { changeProviderProductPublication } from "../provider-product-publication";
import { createPostgresProviderProductPublicationTransactionRepository } from "../provider-product-publication/postgres-provider-product-publication-repository";
import {
  PropellerPublicationWithdrawalError,
  toSafePropellerPublicationWithdrawalRepositoryError,
} from "./propeller-publication-withdrawal-errors";
import type {
  PropellerPublicationWithdrawalPublicComponent,
  PropellerPublicationWithdrawalRepository,
  PropellerPublicationWithdrawalTransaction,
} from "./propeller-publication-withdrawal-types";

type ComponentRow = {
  id: string;
  category_slug: string;
  catalog_status: string;
  withdrawn_at: Date | null;
};

function toWithdrawalComponent(
  row: ComponentRow,
): PropellerPublicationWithdrawalPublicComponent {
  if (
    !isBuilderComponentRouteSlug(row.category_slug) ||
    !isPublicComponentCatalogStatus(row.catalog_status)
  ) {
    throw new PropellerPublicationWithdrawalError(
      "repository-error",
      "Données de retrait du composant incohérentes.",
    );
  }

  return {
    id: row.id,
    categorySlug: row.category_slug,
    catalogStatus: row.catalog_status,
    withdrawnAt: row.withdrawn_at,
  };
}

function createTransactionContext(
  transaction: TransactionSql,
): PropellerPublicationWithdrawalTransaction {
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
        throw toSafePropellerPublicationWithdrawalRepositoryError(
          error,
          "Verrouillage du produit fournisseur impossible.",
        );
      }
    },
    getPublicationByProviderProductId(input) {
      return publicationRepository.getPublicationByProviderProductId(input);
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
        `) as ComponentRow[];

        return rows[0] ? toWithdrawalComponent(rows[0]) : null;
      } catch (error) {
        throw toSafePropellerPublicationWithdrawalRepositoryError(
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
          returning
            id,
            (
              select slug
              from public.component_categories
              where id = public.components.category_id
            ) as category_slug,
            catalog_status,
            withdrawn_at
        `) as ComponentRow[];

        if (!rows[0]) {
          throw new PropellerPublicationWithdrawalError(
            "public-component-not-found",
            "Composant public introuvable.",
          );
        }

        return toWithdrawalComponent(rows[0]);
      } catch (error) {
        throw toSafePropellerPublicationWithdrawalRepositoryError(
          error,
          "Retrait du composant public impossible.",
        );
      }
    },
    withdrawProviderProductPublication(input) {
      return changeProviderProductPublication({
        repository: publicationRepository,
        providerProductId: input.providerProductId,
        nextStatus: "withdrawn",
        note: input.note,
        clock: { now: () => input.withdrawnAt },
      });
    },
  };
}

export function createPostgresPropellerPublicationWithdrawalRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): PropellerPublicationWithdrawalRepository {
  return {
    async withTransaction(operation) {
      return (await sql.begin(async (transaction) =>
        operation(createTransactionContext(transaction)),
      )) as Awaited<ReturnType<typeof operation>>;
    },
  };
}

export function createPostgresPropellerPublicationWithdrawalTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): PropellerPublicationWithdrawalRepository {
  return {
    withTransaction(operation) {
      return operation(createTransactionContext(transaction));
    },
  };
}
