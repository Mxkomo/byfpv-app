export type ProviderProductReviewErrorCode =
  | "invalid-input"
  | "not-found"
  | "repository-error";

export class ProviderProductReviewError extends Error {
  readonly code: ProviderProductReviewErrorCode;

  constructor(code: ProviderProductReviewErrorCode, message: string) {
    super(message);
    this.name = "ProviderProductReviewError";
    this.code = code;
  }
}

export function toSafeProviderProductReviewRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ProviderProductReviewError) {
    return error;
  }

  return new ProviderProductReviewError("repository-error", message);
}
