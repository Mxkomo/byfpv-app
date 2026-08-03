import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { FpvCameraSpecifications } from "../../features/catalog/fpv-camera-specifications";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "../component-publication/postgres-component-publication-repository";
import type {
  PostgresComponentPublicationRepositoryConfiguration,
} from "../component-publication/postgres-component-publication-types";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createFpvCameraPublicationSourceReader } from "./fpv-camera-publication-source";
import type {
  FpvCameraPublicationRepository,
  FpvCameraPublicationTransaction,
} from "./fpv-camera-publication-types";
import {
  FPV_CAMERA_POSTGRES_PUBLICATION_ERRORS,
  FPV_CAMERA_POSTGRES_PUBLICATION_MESSAGES,
  parseFpvCameraPublicationPublicSpecifications,
} from "./postgres-fpv-camera-publication-mappers";

const configuration = {
  category: "fpv-camera",
  parsePublicSpecifications: parseFpvCameraPublicationPublicSpecifications,
  messages: FPV_CAMERA_POSTGRES_PUBLICATION_MESSAGES,
  errors: FPV_CAMERA_POSTGRES_PUBLICATION_ERRORS,
  createCategoryTransaction({ commonTransaction }) {
    const sourceReader = createFpvCameraPublicationSourceReader({
      sourceReader: commonTransaction,
    });

    return {
      ...commonTransaction,
      ...sourceReader,
    };
  },
} satisfies PostgresComponentPublicationRepositoryConfiguration<
  "fpv-camera",
  FpvCameraSpecifications,
  FpvCameraPublicationTransaction
>;

export function createPostgresFpvCameraPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): FpvCameraPublicationRepository {
  return createPostgresComponentPublicationRepository({
    config,
    sql,
    configuration,
  });
}

export function createPostgresFpvCameraPublicationTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): FpvCameraPublicationRepository {
  return createPostgresComponentPublicationTransactionRepository({
    transaction,
    configuration,
  });
}
