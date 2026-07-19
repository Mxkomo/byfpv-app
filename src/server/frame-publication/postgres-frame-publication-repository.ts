import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import type {
  PostgresComponentPublicationRepositoryConfiguration,
} from "../component-publication/postgres-component-publication-types";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "../component-publication/postgres-component-publication-repository";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  FRAME_POSTGRES_PUBLICATION_ERRORS,
  FRAME_POSTGRES_PUBLICATION_MESSAGES,
  parseFramePublicationPublicSpecifications,
  toFramePublicationSourceFromProviderSource,
} from "./postgres-frame-publication-mappers";
import type {
  FramePublicationRepository,
  FramePublicationTransaction,
} from "./frame-publication-types";

const configuration = {
  category: "frame",
  parsePublicSpecifications: parseFramePublicationPublicSpecifications,
  messages: FRAME_POSTGRES_PUBLICATION_MESSAGES,
  errors: FRAME_POSTGRES_PUBLICATION_ERRORS,
  createCategoryTransaction({ commonTransaction }) {
    return {
      ...commonTransaction,
      async getFramePublicationSource(input) {
        const source =
          await commonTransaction.getProviderProductPublicationSource(input);

        return source
          ? toFramePublicationSourceFromProviderSource(source)
          : null;
      },
    };
  },
} satisfies PostgresComponentPublicationRepositoryConfiguration<
  "frame",
  FrameSpecifications,
  FramePublicationTransaction
>;

export function createPostgresFramePublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): FramePublicationRepository {
  return createPostgresComponentPublicationRepository({
    config,
    sql,
    configuration,
  });
}

export function createPostgresFramePublicationTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): FramePublicationRepository {
  return createPostgresComponentPublicationTransactionRepository({
    transaction,
    configuration,
  });
}
