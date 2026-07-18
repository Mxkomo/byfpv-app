import "server-only";

import postgres, { type JSONValue, type Sql, type TransactionSql } from "postgres";
import { PropellerSpecificationsSchema } from "../../features/catalog/propeller-specifications";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { changeProviderProductPublication } from "../provider-product-publication";
import { createPostgresProviderProductPublicationTransactionRepository } from "../provider-product-publication/postgres-provider-product-publication-repository";
import { createPostgresProviderPublicationReadinessRepository } from "../provider-publication-readiness/postgres-provider-publication-readiness-repository";
import {
  isComponentPublicationComponentsSlugUniqueViolation,
} from "../component-publication";
import {
  runPostgresComponentPublicationTransaction,
  runPostgresComponentPublicationTransactionBound,
} from "../component-publication/postgres-component-publication-repository";
import {
  PropellerPublicationError,
  toSafePropellerPublicationRepositoryError,
} from "./propeller-publication-errors";
import type {
  PropellerPublicationPublicComponent,
  PropellerPublicationRepository,
  PropellerPublicationTransaction,
} from "./propeller-publication-types";

type CategoryRow = {
  id: string;
  slug: "propeller";
};

type ComponentRow = {
  id: string;
  category_id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  specifications: unknown;
  price_cents: number | null;
  catalog_status: string;
  withdrawn_at: Date | null;
};

type SlugConflictRow = {
  id: string;
  slug: string;
};

function isComponentsSlugUniqueViolation(error: unknown) {
  return isComponentPublicationComponentsSlugUniqueViolation(error);
}

function toComponent(row: ComponentRow): PropellerPublicationPublicComponent {
  if (
    row.price_cents !== null ||
    row.catalog_status !== "active" ||
    row.withdrawn_at !== null
  ) {
    throw new PropellerPublicationError(
      "invalid-database-data",
      "Composant public propeller incohérent.",
    );
  }

  const parsedSpecifications = PropellerSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new PropellerPublicationError(
      "invalid-database-data",
      "Spécifications du composant public propeller incohérentes.",
    );
  }

  return {
    id: row.id,
    categoryId: row.category_id,
    brand: row.brand,
    model: row.model,
    slug: row.slug,
    description: row.description,
    imageUrl: row.image_url,
    specifications: parsedSpecifications.data,
    priceCents: null,
    catalogStatus: "active",
    withdrawnAt: null,
  };
}

function createTransactionContext({
  config,
  transaction,
}: {
  config: ProductIngestionDatabaseConfig;
  transaction: TransactionSql;
}): PropellerPublicationTransaction {
  const publicationRepository =
    createPostgresProviderProductPublicationTransactionRepository({
      transaction,
    });

  return {
    readinessRepository: createPostgresProviderPublicationReadinessRepository({
      config,
      sql: transaction,
    }),
    publicationRepository,

    async lockProviderProductForPublication(input) {
      try {
        const rows = (await transaction`
          select id
          from private.provider_products
          where id = ${input.providerProductId}
          for update
        `) as { id: string }[];

        return rows.length === 1;
      } catch (error) {
        throw toSafePropellerPublicationRepositoryError(
          error,
          "Verrouillage du produit fournisseur impossible.",
        );
      }
    },

    async getPublicationByProviderProductId(input) {
      return publicationRepository.getPublicationByProviderProductId(input);
    },

    async getPublicCategoryBySlug(input) {
      try {
        const rows = (await transaction`
          select id, slug
          from public.component_categories
          where slug = ${input.slug}
          limit 1
        `) as CategoryRow[];

        return rows[0] ? { id: rows[0].id, slug: rows[0].slug } : null;
      } catch (error) {
        throw toSafePropellerPublicationRepositoryError(
          error,
          "Lecture de la catégorie publique impossible.",
        );
      }
    },

    async findPublicComponentSlugConflict(input) {
      try {
        const rows = (await transaction`
          select id, slug
          from public.components
          where slug = ${input.slug}
          limit 1
        `) as SlugConflictRow[];

        return rows[0] ? { id: rows[0].id, slug: rows[0].slug } : null;
      } catch (error) {
        throw toSafePropellerPublicationRepositoryError(
          error,
          "Lecture du slug du composant public impossible.",
        );
      }
    },

    async createPublicComponent(input) {
      let rows: ComponentRow[];

      try {
        rows = (await transaction`
          insert into public.components (
            category_id,
            brand,
            model,
            slug,
            description,
            image_url,
            specifications,
            price_cents,
            catalog_status,
            withdrawn_at,
            created_at,
            updated_at
          )
          values (
            ${input.categoryId},
            ${input.brand},
            ${input.model},
            ${input.slug},
            ${input.description},
            ${input.imageUrl},
            ${transaction.json(input.specifications as JSONValue)},
            ${input.priceCents},
            ${input.catalogStatus},
            ${input.withdrawnAt},
            ${input.createdAt},
            ${input.createdAt}
          )
          returning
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
        `) as ComponentRow[];
      } catch (error) {
        if (isComponentsSlugUniqueViolation(error)) {
          throw new PropellerPublicationError(
            "slug-conflict",
            "Un composant public utilise déjà ce slug.",
          );
        }

        throw toSafePropellerPublicationRepositoryError(
          error,
          "Création du composant public impossible.",
        );
      }

      const row = rows[0];

      if (!row) {
        throw new PropellerPublicationError(
          "repository-error",
          "Création du composant public impossible.",
        );
      }

      return toComponent(row);
    },

    async publishProviderProduct(input) {
      return changeProviderProductPublication({
        repository: publicationRepository,
        providerProductId: input.providerProductId,
        nextStatus: "published",
        publicComponentId: input.publicComponentId,
        note: input.note,
        clock: { now: () => input.publishedAt },
      });
    },
  };
}

export function createPostgresPropellerPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): PropellerPublicationRepository {
  return {
    async withTransaction<T>(operation: (transaction: PropellerPublicationTransaction) => Promise<T>) {
      return runPostgresComponentPublicationTransaction({
        sql,
        createTransactionContext: (transaction) =>
          createTransactionContext({ config, transaction }),
        operation,
        toSafeError: (error) =>
          toSafePropellerPublicationRepositoryError(
            error,
            "Transaction de publication propeller impossible.",
          ),
      });
    },
  };
}

export function createPostgresPropellerPublicationTransactionRepository({
  config,
  transaction,
}: {
  config: ProductIngestionDatabaseConfig;
  transaction: TransactionSql;
}): PropellerPublicationRepository {
  return {
    withTransaction(operation) {
      return runPostgresComponentPublicationTransactionBound({
        transaction,
        createTransactionContext: (currentTransaction) =>
          createTransactionContext({ config, transaction: currentTransaction }),
        operation,
        toSafeError: (error) =>
          toSafePropellerPublicationRepositoryError(
            error,
            "Transaction de publication propeller impossible.",
          ),
      });
    },
  };
}
