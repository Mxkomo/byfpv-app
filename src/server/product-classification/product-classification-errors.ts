export type ProductClassificationErrorCode =
  | "invalid-input"
  | "repository-error";

export class ProductClassificationError extends Error {
  readonly code: ProductClassificationErrorCode;

  constructor(code: ProductClassificationErrorCode, message: string) {
    super(message);
    this.name = "ProductClassificationError";
    this.code = code;
  }
}

export function toSafeClassificationRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ProductClassificationError) {
    return error;
  }

  return new ProductClassificationError("repository-error", message);
}
