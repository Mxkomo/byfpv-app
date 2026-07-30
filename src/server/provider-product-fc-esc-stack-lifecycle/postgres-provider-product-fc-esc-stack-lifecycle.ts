import "server-only";

import type { Sql, TransactionSql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresFcEscStackPublicationRepository,
  createPostgresFcEscStackPublicationTransactionRepository,
} from "../fc-esc-stack-publication/postgres-fc-esc-stack-publication-repository";
import {
  createPostgresFcEscStackPublicationWithdrawalRepository,
  createPostgresFcEscStackPublicationWithdrawalTransactionRepository,
} from "../fc-esc-stack-publication-withdrawal/postgres-fc-esc-stack-publication-withdrawal-repository";
import {
  createProviderProductFcEscStackLifecycleService,
} from "./provider-product-fc-esc-stack-lifecycle";
import type {
  ProviderProductFcEscStackLifecycleDependencies,
  ProviderProductFcEscStackLifecycleService,
} from "./provider-product-fc-esc-stack-lifecycle-types";

export type CreatePostgresProviderProductFcEscStackLifecycleServiceOptions =
  Readonly<{
    config: ProductIngestionDatabaseConfig;
    sql: Sql;
  }>;

export type CreatePostgresProviderProductFcEscStackLifecycleTransactionServiceOptions =
  Readonly<{
    transaction: TransactionSql;
  }>;

export function createPostgresProviderProductFcEscStackLifecycleService({
  config,
  sql,
}: CreatePostgresProviderProductFcEscStackLifecycleServiceOptions): ProviderProductFcEscStackLifecycleService {
  const dependencies = {
    publicationRepository: createPostgresFcEscStackPublicationRepository({
      config,
      sql,
    }),
    withdrawalRepository:
      createPostgresFcEscStackPublicationWithdrawalRepository({
        config,
        sql,
      }),
  } satisfies ProviderProductFcEscStackLifecycleDependencies;

  return createProviderProductFcEscStackLifecycleService(dependencies);
}

export function createPostgresProviderProductFcEscStackLifecycleTransactionService({
  transaction,
}: CreatePostgresProviderProductFcEscStackLifecycleTransactionServiceOptions): ProviderProductFcEscStackLifecycleService {
  const dependencies = {
    publicationRepository:
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction,
      }),
    withdrawalRepository:
      createPostgresFcEscStackPublicationWithdrawalTransactionRepository({
        transaction,
      }),
  } satisfies ProviderProductFcEscStackLifecycleDependencies;

  return createProviderProductFcEscStackLifecycleService(dependencies);
}
