import "server-only";

import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresGenericPublicationRepository,
  createPostgresGenericPublicationTransactionRepository,
} from "../generic-component-publication/postgres-generic-component-publication-repository";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "./video-transmitter-config";
import type { VideoTransmitterPublicationRepository } from "./video-transmitter-publication";

export function createPostgresVideoTransmitterPublicationRepository(args: {
  config: ProductIngestionDatabaseConfig;
  sql?: Parameters<typeof createPostgresGenericPublicationRepository>[1]["sql"];
}): VideoTransmitterPublicationRepository {
  return createPostgresGenericPublicationRepository(
    VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
    args,
  );
}

export function createPostgresVideoTransmitterPublicationTransactionRepository(
  args: Parameters<typeof createPostgresGenericPublicationTransactionRepository>[1],
): VideoTransmitterPublicationRepository {
  return createPostgresGenericPublicationTransactionRepository(
    VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
    args,
  );
}
