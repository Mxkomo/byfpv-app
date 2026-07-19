import "server-only";

import postgres, {
  type JSONValue,
  type Sql,
  type TransactionSql,
} from "postgres";
import {
  runPostgresComponentPublicationTransaction,
  runPostgresComponentPublicationTransactionBound,
} from "../component-publication/postgres-component-publication-repository";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { changeProviderProductPublication } from "../provider-product-publication";
import { createPostgresProviderProductPublicationTransactionRepository } from "../provider-product-publication/postgres-provider-product-publication-repository";
import {
  FramePublicationError,
  toSafeFramePublicationRepositoryError,
} from "./frame-publication-errors";
import {
  isFramePublicationComponentsSlugUniqueViolation,
  toFramePublicationCategoryFromPostgresRow,
  toFramePublicationComponentFromPostgresRow,
  toFramePublicationSlugConflictFromPostgresRow,
  toFramePublicationSourceFromPostgresRow,
  type FramePublicationCategoryRow,
  type FramePublicationComponentRow,
  type FramePublicationSlugConflictRow,
  type FramePublicationSourceRow,
} from "./postgres-frame-publication-mappers";
import type {
  FramePublicationRepository,
  FramePublicationTransaction,
} from "./frame-publication-types";

function createTransactionContext({
  transaction,
}: {
  transaction: TransactionSql;
}): FramePublicationTransaction {
  const publicationRepository =
    createPostgresProviderProductPublicationTransactionRepository({
      transaction,
    });

  return {
    publicationRepository,

    async lockProviderProductForPublication(input) {
      try {
        const rows = (await transaction`
          select id
          from private.provider_products
          where id = ${input.providerProductId}
          for update
        `) as Array<{ id: string }>;

        return rows.length === 1;
      } catch (error) {
        throw toSafeFramePublicationRepositoryError(
          error,
          "Verrouillage du produit fournisseur impossible.",
        );
      }
    },

    async getFramePublicationSource(input) {
      try {
        const rows = (await transaction`
          select
            product.id,
            product.review_status,
            product.reviewed_category,
            product.title,
            product.image_url,
            product.classification_category,
            product.classification_confidence,
            extraction.extractor_version as extraction_extractor_version,
            extraction.category as extraction_category,
            extraction.specs as extraction_specs
          from private.provider_products product
          left join lateral (
            select
              spec.extractor_version,
              spec.category,
              spec.specs
            from private.provider_product_spec_extractions spec
            where spec.provider_product_id = product.id
              and spec.extractor_version = ${input.extractorVersion}
            order by spec.extracted_at desc, spec.id asc
            limit 1
          ) extraction on true
          where product.id = ${input.providerProductId}
          limit 1
        `) as FramePublicationSourceRow[];

        return rows[0]
          ? toFramePublicationSourceFromPostgresRow(rows[0])
          : null;
      } catch (error) {
        throw toSafeFramePublicationRepositoryError(
          error,
          "Lecture des données de publication frame impossible.",
        );
      }
    },

    getPublicationByProviderProductId(input) {
      return publicationRepository.getPublicationByProviderProductId(input);
    },

    async getPublicCategoryBySlug(input) {
      try {
        const rows = (await transaction`
          select id, slug
          from public.component_categories
          where slug = ${input.slug}
          limit 1
        `) as FramePublicationCategoryRow[];

        return rows[0]
          ? toFramePublicationCategoryFromPostgresRow(rows[0])
          : null;
      } catch (error) {
        throw toSafeFramePublicationRepositoryError(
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
        `) as FramePublicationSlugConflictRow[];

        return rows[0]
          ? toFramePublicationSlugConflictFromPostgresRow(rows[0])
          : null;
      } catch (error) {
        throw toSafeFramePublicationRepositoryError(
          error,
          "Lecture du slug du composant public impossible.",
        );
      }
    },

    async createPublicComponent(input) {
      let rows: FramePublicationComponentRow[];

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
        `) as FramePublicationComponentRow[];
      } catch (error) {
        if (isFramePublicationComponentsSlugUniqueViolation(error)) {
          throw new FramePublicationError(
            "slug-conflict",
            "Un composant public utilise déjà ce slug.",
          );
        }

        throw toSafeFramePublicationRepositoryError(
          error,
          "Création du composant public impossible.",
        );
      }

      const row = rows[0];

      if (!row) {
        throw new FramePublicationError(
          "public-component-insert-failed",
          "Création du composant public impossible.",
        );
      }

      return toFramePublicationComponentFromPostgresRow(row);
    },

    publishProviderProduct(input) {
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

export function createPostgresFramePublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): FramePublicationRepository {
  return {
    withTransaction(operation) {
      return runPostgresComponentPublicationTransaction({
        sql,
        createTransactionContext: (transaction) =>
          createTransactionContext({ transaction }),
        operation,
        toSafeError: (error) =>
          toSafeFramePublicationRepositoryError(
            error,
            "Transaction de publication frame impossible.",
          ),
      });
    },
  };
}

export function createPostgresFramePublicationTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): FramePublicationRepository {
  return {
    withTransaction(operation) {
      return runPostgresComponentPublicationTransactionBound({
        transaction,
        createTransactionContext: (currentTransaction) =>
          createTransactionContext({ transaction: currentTransaction }),
        operation,
        toSafeError: (error) =>
          toSafeFramePublicationRepositoryError(
            error,
            "Transaction de publication frame impossible.",
          ),
      });
    },
  };
}
