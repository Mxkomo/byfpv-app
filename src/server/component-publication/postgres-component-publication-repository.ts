import "server-only";

import postgres, {
  type JSONValue,
  type Sql,
  type TransactionSql,
} from "postgres";
import type {
  BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import type {
  ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";
import { changeProviderProductPublication } from "../provider-product-publication";
import { createPostgresProviderProductPublicationTransactionRepository } from "../provider-product-publication/postgres-provider-product-publication-repository";
import type {
  ComponentPublicationRepository,
  ComponentPublicationTransaction,
} from "./component-publication-types";
import {
  isComponentPublicationComponentsSlugUniqueViolation,
  toComponentPublicationCategoryFromPostgresRow,
  toComponentPublicationComponentFromPostgresRow,
  toComponentPublicationProviderSourceFromPostgresRow,
  toComponentPublicationSlugConflictFromPostgresRow,
} from "./postgres-component-publication-mappers";
import type {
  ComponentPublicationCategoryRow,
  ComponentPublicationComponentRow,
  ComponentPublicationProviderSourceRow,
  ComponentPublicationSlugConflictRow,
  PostgresComponentPublicationRepositoryConfiguration,
  PostgresComponentPublicationTransaction,
} from "./postgres-component-publication-types";

function toSafeRepositoryError(
  error: unknown,
  message: string,
  configuration: {
    errors: {
      toSafeError(error: unknown, message: string): Error;
    };
  },
) {
  return configuration.errors.toSafeError(error, message);
}

function createPostgresComponentPublicationTransactionContext<
  TCategory extends BuilderComponentRouteSlug,
  TSpecifications extends JSONValue,
  TTransaction extends ComponentPublicationTransaction,
>({
  transaction,
  configuration,
}: {
  transaction: TransactionSql;
  configuration: PostgresComponentPublicationRepositoryConfiguration<
    TCategory,
    TSpecifications,
    TTransaction
  >;
}): TTransaction {
  const publicationRepository =
    createPostgresProviderProductPublicationTransactionRepository({
      transaction,
    });
  const { errors, messages } = configuration;

  const commonTransaction: PostgresComponentPublicationTransaction<
    TCategory,
    TSpecifications
  > = {
    publicationRepository,

    async lockProviderProductForPublication(input) {
      try {
        const rows = (await transaction`
          select id
          from private.provider_products
          where id = ${input.providerProductId}
          for update
        `) as Array<{ id: unknown }>;

        return rows.length === 1;
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.lockProviderProduct,
          configuration,
        );
      }
    },

    async getProviderProductPublicationSource(input) {
      let rows: ComponentPublicationProviderSourceRow[];

      try {
        rows = (await transaction`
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
        `) as ComponentPublicationProviderSourceRow[];
      } catch (error) {
        throw toSafeRepositoryError(error, messages.readSource, configuration);
      }

      const row = rows[0];

      if (!row) {
        return null;
      }

      try {
        return toComponentPublicationProviderSourceFromPostgresRow({
          row,
          expectedProviderProductId: input.providerProductId,
          errors,
          messages,
        });
      } catch (error) {
        throw toSafeRepositoryError(error, messages.readSource, configuration);
      }
    },

    getPublicationByProviderProductId(input) {
      return publicationRepository.getPublicationByProviderProductId(input);
    },

    async getPublicCategoryBySlug(input) {
      let rows: ComponentPublicationCategoryRow[];

      try {
        rows = (await transaction`
          select id, slug
          from public.component_categories
          where slug = ${input.slug}
          limit 1
        `) as ComponentPublicationCategoryRow[];
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.readCategory,
          configuration,
        );
      }

      return rows[0]
        ? toComponentPublicationCategoryFromPostgresRow({
            row: rows[0],
            expectedCategory: configuration.category,
            errors,
            messages,
          })
        : null;
    },

    async findPublicComponentSlugConflict(input) {
      let rows: ComponentPublicationSlugConflictRow[];

      try {
        rows = (await transaction`
          select id, slug
          from public.components
          where slug = ${input.slug}
          limit 1
        `) as ComponentPublicationSlugConflictRow[];
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.readSlugConflict,
          configuration,
        );
      }

      return rows[0]
        ? toComponentPublicationSlugConflictFromPostgresRow({
            row: rows[0],
            errors,
            messages,
          })
        : null;
    },

    async createPublicComponent(input) {
      let rows: ComponentPublicationComponentRow[];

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
            ${transaction.json(input.specifications)},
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
        `) as ComponentPublicationComponentRow[];
      } catch (error) {
        if (isComponentPublicationComponentsSlugUniqueViolation(error)) {
          throw errors.slugConflict();
        }

        throw toSafeRepositoryError(
          error,
          messages.createComponent,
          configuration,
        );
      }

      const row = rows[0];

      if (!row) {
        throw errors.componentInsertFailed();
      }

      return toComponentPublicationComponentFromPostgresRow({
        row,
        parsePublicSpecifications: configuration.parsePublicSpecifications,
        errors,
        messages,
      });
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

  return configuration.createCategoryTransaction({
    transaction,
    commonTransaction,
  });
}

export async function runPostgresComponentPublicationTransaction<
  T,
  TTransaction,
>({
  sql,
  createTransactionContext,
  operation,
  toSafeError,
}: {
  sql: Sql;
  createTransactionContext(transaction: TransactionSql): TTransaction;
  operation(transaction: TTransaction): Promise<T>;
  toSafeError(error: unknown): Error;
}) {
  try {
    return (await sql.begin(async (transaction) =>
      operation(createTransactionContext(transaction)),
    )) as T;
  } catch (error) {
    throw toSafeError(error);
  }
}

export async function runPostgresComponentPublicationTransactionBound<
  T,
  TTransaction,
>({
  transaction,
  createTransactionContext,
  operation,
  toSafeError,
}: {
  transaction: TransactionSql;
  createTransactionContext(transaction: TransactionSql): TTransaction;
  operation(transaction: TTransaction): Promise<T>;
  toSafeError(error: unknown): Error;
}) {
  try {
    return await operation(createTransactionContext(transaction));
  } catch (error) {
    throw toSafeError(error);
  }
}

export function createPostgresComponentPublicationRepository<
  TCategory extends BuilderComponentRouteSlug,
  TSpecifications extends JSONValue,
  TTransaction extends ComponentPublicationTransaction,
>({
  config,
  configuration,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  configuration: PostgresComponentPublicationRepositoryConfiguration<
    TCategory,
    TSpecifications,
    TTransaction
  >;
  sql?: Sql;
}): ComponentPublicationRepository<TTransaction> {
  return {
    withTransaction(operation) {
      return runPostgresComponentPublicationTransaction({
        sql,
        createTransactionContext: (transaction) =>
          createPostgresComponentPublicationTransactionContext({
            transaction,
            configuration,
          }),
        operation,
        toSafeError: (error) =>
          toSafeRepositoryError(
            error,
            configuration.messages.transaction,
            configuration,
          ),
      });
    },
  };
}

export function createPostgresComponentPublicationTransactionRepository<
  TCategory extends BuilderComponentRouteSlug,
  TSpecifications extends JSONValue,
  TTransaction extends ComponentPublicationTransaction,
>({
  transaction,
  configuration,
}: {
  transaction: TransactionSql;
  configuration: PostgresComponentPublicationRepositoryConfiguration<
    TCategory,
    TSpecifications,
    TTransaction
  >;
}): ComponentPublicationRepository<TTransaction> {
  return {
    withTransaction(operation) {
      return runPostgresComponentPublicationTransactionBound({
        transaction,
        createTransactionContext: (currentTransaction) =>
          createPostgresComponentPublicationTransactionContext({
            transaction: currentTransaction,
            configuration,
          }),
        operation,
        toSafeError: (error) =>
          toSafeRepositoryError(
            error,
            configuration.messages.transaction,
            configuration,
          ),
      });
    },
  };
}
