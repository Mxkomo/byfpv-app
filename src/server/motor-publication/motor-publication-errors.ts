export type MotorPublicationErrorCode =
  | "invalid-input"
  | "provider-product-not-found"
  | "review-not-approved"
  | "unsupported-category"
  | "draft-not-ready"
  | "quality-blocked"
  | "quality-warning-unacknowledged"
  | "stale-quality-acknowledgement"
  | "public-category-not-found"
  | "slug-conflict"
  | "publication-already-linked"
  | "publication-already-published"
  | "publication-withdrawn"
  | "invalid-publication-state"
  | "public-component-insert-failed"
  | "publication-foundation-failed"
  | "repository-error"
  | "invalid-database-data";

export class MotorPublicationError extends Error {
  readonly code: MotorPublicationErrorCode;

  constructor(code: MotorPublicationErrorCode, message: string) {
    super(message);
    this.name = "MotorPublicationError";
    this.code = code;
  }
}

export function toSafeMotorPublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof MotorPublicationError) {
    return error;
  }

  return new MotorPublicationError("repository-error", message);
}
