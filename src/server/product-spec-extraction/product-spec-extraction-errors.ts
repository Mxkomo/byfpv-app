export type ProductSpecExtractionErrorCode =
  | "invalid-input"
  | "repository-error";

export class ProductSpecExtractionError extends Error {
  readonly code: ProductSpecExtractionErrorCode;

  constructor(code: ProductSpecExtractionErrorCode, message: string) {
    super(message);
    this.name = "ProductSpecExtractionError";
    this.code = code;
  }
}

export function toSafeSpecExtractionRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ProductSpecExtractionError) {
    return error;
  }

  return new ProductSpecExtractionError("repository-error", message);
}
