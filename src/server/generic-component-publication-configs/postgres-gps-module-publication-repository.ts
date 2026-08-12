import "server-only";

import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresGenericPublicationRepository,
  createPostgresGenericPublicationTransactionRepository,
} from "../generic-component-publication/postgres-generic-component-publication-repository";
import { GPS_MODULE_PUBLICATION_CONFIG } from "./gps-module-config";
import type { GpsModulePublicationRepository } from "./gps-module-publication";

export function createPostgresGpsModulePublicationRepository(args: {
  config: ProductIngestionDatabaseConfig;
  sql?: Parameters<typeof createPostgresGenericPublicationRepository>[1]["sql"];
}): GpsModulePublicationRepository {
  return createPostgresGenericPublicationRepository(
    GPS_MODULE_PUBLICATION_CONFIG,
    args,
  );
}

export function createPostgresGpsModulePublicationTransactionRepository(
  args: Parameters<typeof createPostgresGenericPublicationTransactionRepository>[1],
): GpsModulePublicationRepository {
  return createPostgresGenericPublicationTransactionRepository(
    GPS_MODULE_PUBLICATION_CONFIG,
    args,
  );
}
