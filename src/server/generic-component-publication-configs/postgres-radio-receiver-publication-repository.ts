import "server-only";

import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresGenericPublicationRepository,
  createPostgresGenericPublicationTransactionRepository,
} from "../generic-component-publication/postgres-generic-component-publication-repository";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "./radio-receiver-config";
import type { RadioReceiverPublicationRepository } from "./radio-receiver-publication";

export function createPostgresRadioReceiverPublicationRepository(args: {
  config: ProductIngestionDatabaseConfig;
  sql?: Parameters<typeof createPostgresGenericPublicationRepository>[1]["sql"];
}): RadioReceiverPublicationRepository {
  return createPostgresGenericPublicationRepository(
    RADIO_RECEIVER_PUBLICATION_CONFIG,
    args,
  );
}

export function createPostgresRadioReceiverPublicationTransactionRepository(
  args: Parameters<typeof createPostgresGenericPublicationTransactionRepository>[1],
): RadioReceiverPublicationRepository {
  return createPostgresGenericPublicationTransactionRepository(
    RADIO_RECEIVER_PUBLICATION_CONFIG,
    args,
  );
}
