export type MotorPublicationWithdrawalErrorCode =
  | "invalid-input"
  | "provider-product-not-found"
  | "publication-not-found"
  | "publication-not-linked"
  | "unsupported-category"
  | "publication-not-published"
  | "invalid-publication-state"
  | "public-component-not-found"
  | "invalid-component-state"
  | "publication-foundation-failed"
  | "repository-error"
  | "invalid-database-data";

export class MotorPublicationWithdrawalError extends Error {
  readonly code: MotorPublicationWithdrawalErrorCode;

  constructor(code: MotorPublicationWithdrawalErrorCode, message: string) {
    super(message);
    this.name = "MotorPublicationWithdrawalError";
    this.code = code;
  }
}

export function toSafeMotorPublicationWithdrawalRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof MotorPublicationWithdrawalError) {
    return error;
  }

  return new MotorPublicationWithdrawalError("repository-error", message);
}
