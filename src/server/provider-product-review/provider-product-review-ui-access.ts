import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
  type ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";

export type ProviderProductReviewUiAccessErrorCode =
  | "disabled"
  | "remote-database";

export class ProviderProductReviewUiAccessError extends Error {
  readonly code: ProviderProductReviewUiAccessErrorCode;

  constructor(code: ProviderProductReviewUiAccessErrorCode, message: string) {
    super(message);
    this.name = "ProviderProductReviewUiAccessError";
    this.code = code;
  }
}

export function isProviderProductReviewUiEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PROVIDER_PRODUCT_REVIEW_UI_ENABLED === "1";
}

export function loadProviderProductReviewUiDatabaseConfig(
  environment: Record<string, string | undefined>,
): ProductIngestionDatabaseConfig {
  if (!isProviderProductReviewUiEnabled(environment)) {
    throw new ProviderProductReviewUiAccessError(
      "disabled",
      "Interface de revue fournisseur désactivée.",
    );
  }

  const config = loadProductIngestionDatabaseConfig(environment);

  if (!isLocalProductIngestionDatabase(config)) {
    throw new ProviderProductReviewUiAccessError(
      "remote-database",
      "Interface de revue fournisseur limitée à une base locale.",
    );
  }

  return config;
}
