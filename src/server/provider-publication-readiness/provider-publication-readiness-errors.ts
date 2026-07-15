export type ProviderPublicationReadinessErrorCode =
  | "invalid-input"
  | "not-found"
  | "repository-error"
  | "invalid-database-data";

export class ProviderPublicationReadinessError extends Error {
  readonly code: ProviderPublicationReadinessErrorCode;

  constructor(code: ProviderPublicationReadinessErrorCode, message: string) {
    super(message);
    this.name = "ProviderPublicationReadinessError";
    this.code = code;
  }
}

export function toSafeProviderPublicationReadinessRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ProviderPublicationReadinessError) {
    return error;
  }

  return new ProviderPublicationReadinessError("repository-error", message);
}
