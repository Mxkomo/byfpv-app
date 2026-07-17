export type PropellerPublicationErrorCode =
  | "invalid-input"
  | "not-found"
  | "publication-not-ready"
  | "publication-quality-blocked"
  | "publication-quality-warning-unacknowledged"
  | "invalid-quality-acknowledgement"
  | "public-category-not-found"
  | "slug-conflict"
  | "already-published"
  | "withdrawn-republication-not-supported"
  | "existing-component-link"
  | "repository-error"
  | "invalid-database-data";

export class PropellerPublicationError extends Error {
  readonly code: PropellerPublicationErrorCode;

  constructor(code: PropellerPublicationErrorCode, message: string) {
    super(message);
    this.name = "PropellerPublicationError";
    this.code = code;
  }
}

export function toSafePropellerPublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof PropellerPublicationError) {
    return error;
  }

  return new PropellerPublicationError("repository-error", message);
}
