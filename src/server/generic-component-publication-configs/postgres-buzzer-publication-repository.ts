import "server-only";

import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresGenericPublicationRepository,
  createPostgresGenericPublicationTransactionRepository,
} from "../generic-component-publication/postgres-generic-component-publication-repository";
import { BUZZER_PUBLICATION_CONFIG } from "./buzzer-config";
import type { BuzzerPublicationRepository } from "./buzzer-publication";

export function createPostgresBuzzerPublicationRepository(args: {
  config: ProductIngestionDatabaseConfig;
  sql?: Parameters<typeof createPostgresGenericPublicationRepository>[1]["sql"];
}): BuzzerPublicationRepository {
  return createPostgresGenericPublicationRepository(
    BUZZER_PUBLICATION_CONFIG,
    args,
  );
}

export function createPostgresBuzzerPublicationTransactionRepository(
  args: Parameters<typeof createPostgresGenericPublicationTransactionRepository>[1],
): BuzzerPublicationRepository {
  return createPostgresGenericPublicationTransactionRepository(
    BUZZER_PUBLICATION_CONFIG,
    args,
  );
}
