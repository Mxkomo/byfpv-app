import "server-only";

import {
  loadProductIngestionDatabaseConfig,
  type ProductIngestionDatabaseConfig,
} from "./database-config";

export function loadProductIngestionDatabaseConfigFromProcessEnv(): ProductIngestionDatabaseConfig {
  return loadProductIngestionDatabaseConfig(process.env);
}
