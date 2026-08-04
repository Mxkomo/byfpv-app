import "server-only";

import postgres, { type JSONValue, type Sql, type TransactionSql } from "postgres";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "../component-publication/postgres-component-publication-repository";
import type {
  PostgresComponentPublicationRepositoryConfiguration,
} from "../component-publication/postgres-component-publication-types";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import type { GenericPublicationCategoryConfig } from "./generic-component-publication-config";
import { createGenericPublicationSourceReader } from "./generic-component-publication-source";
import type {
  GenericPublicationRepository,
  GenericPublicationTransaction,
} from "./generic-component-publication-types";
import {
  createGenericPublicationPostgresErrors,
  createGenericPublicationPostgresMessages,
  parseGenericPublicationPublicSpecifications,
} from "./postgres-generic-component-publication-mappers";

function buildConfiguration<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
): PostgresComponentPublicationRepositoryConfiguration<
  TCategory,
  JSONValue,
  GenericPublicationTransaction<TCategory, TSpecs>
> {
  return {
    category: config.category,
    parsePublicSpecifications: (value) =>
      parseGenericPublicationPublicSpecifications(config, value) as JSONValue,
    messages: createGenericPublicationPostgresMessages(config),
    errors: createGenericPublicationPostgresErrors(config),
    createCategoryTransaction({ commonTransaction }) {
      const sourceReader = createGenericPublicationSourceReader(config, {
        sourceReader: commonTransaction,
      });

      return {
        ...commonTransaction,
        ...sourceReader,
      } as unknown as GenericPublicationTransaction<TCategory, TSpecs>;
    },
  };
}

export function createPostgresGenericPublicationRepository<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  {
    config: dbConfig,
    sql = postgres(dbConfig.databaseUrl, { max: 1 }),
  }: { config: ProductIngestionDatabaseConfig; sql?: Sql },
): GenericPublicationRepository<TCategory, TSpecs> {
  return createPostgresComponentPublicationRepository({
    config: dbConfig,
    sql,
    configuration: buildConfiguration(config),
  }) as GenericPublicationRepository<TCategory, TSpecs>;
}

export function createPostgresGenericPublicationTransactionRepository<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  { transaction }: { transaction: TransactionSql },
): GenericPublicationRepository<TCategory, TSpecs> {
  return createPostgresComponentPublicationTransactionRepository({
    transaction,
    configuration: buildConfiguration(config),
  }) as GenericPublicationRepository<TCategory, TSpecs>;
}
