import "server-only";

import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresGenericPublicationRepository,
  createPostgresGenericPublicationTransactionRepository,
} from "../generic-component-publication/postgres-generic-component-publication-repository";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "./video-antenna-config";
import type { VideoAntennaPublicationRepository } from "./video-antenna-publication";

export function createPostgresVideoAntennaPublicationRepository(args: {
  config: ProductIngestionDatabaseConfig;
  sql?: Parameters<typeof createPostgresGenericPublicationRepository>[1]["sql"];
}): VideoAntennaPublicationRepository {
  return createPostgresGenericPublicationRepository(
    VIDEO_ANTENNA_PUBLICATION_CONFIG,
    args,
  );
}

export function createPostgresVideoAntennaPublicationTransactionRepository(
  args: Parameters<typeof createPostgresGenericPublicationTransactionRepository>[1],
): VideoAntennaPublicationRepository {
  return createPostgresGenericPublicationTransactionRepository(
    VIDEO_ANTENNA_PUBLICATION_CONFIG,
    args,
  );
}
