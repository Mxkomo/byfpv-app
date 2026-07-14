export type ProductIngestionErrorCode =
  | "invalid-input"
  | "payload-too-large"
  | "source-error"
  | "repository-error"
  | "configuration";

export class ProductIngestionError extends Error {
  readonly code: ProductIngestionErrorCode;

  constructor(code: ProductIngestionErrorCode, message: string) {
    super(message);
    this.name = "ProductIngestionError";
    this.code = code;
  }
}

export function toSafeIngestionError(error: unknown) {
  if (error instanceof ProductIngestionError) {
    return {
      code: error.code,
      message: error.message,
    };
  }

  return {
    code: "source-error",
    message: "Erreur d’ingestion fournisseur.",
  } as const;
}

export function toSafeRepositoryError(
  error: unknown,
  message: string,
): ProductIngestionError {
  if (error instanceof ProductIngestionError) {
    return error;
  }

  return new ProductIngestionError("repository-error", message);
}
