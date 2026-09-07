import "server-only";

import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresGenericPublicationRepository,
  createPostgresGenericPublicationTransactionRepository,
} from "../generic-component-publication/postgres-generic-component-publication-repository";
import { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } from "./digital-vtx-system-config";
import type { DigitalVtxSystemPublicationRepository } from "./digital-vtx-system-publication";

export function createPostgresDigitalVtxSystemPublicationRepository(args: {
  config: ProductIngestionDatabaseConfig;
  sql?: Parameters<typeof createPostgresGenericPublicationRepository>[1]["sql"];
}): DigitalVtxSystemPublicationRepository {
  return createPostgresGenericPublicationRepository(
    DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
    args,
  );
}

export function createPostgresDigitalVtxSystemPublicationTransactionRepository(
  args: Parameters<typeof createPostgresGenericPublicationTransactionRepository>[1],
): DigitalVtxSystemPublicationRepository {
  return createPostgresGenericPublicationTransactionRepository(
    DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
    args,
  );
}
