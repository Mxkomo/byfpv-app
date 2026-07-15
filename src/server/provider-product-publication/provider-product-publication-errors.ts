export type ProviderProductPublicationErrorCode =
  | "invalid-input"
  | "not-found"
  | "repository-error";

export class ProviderProductPublicationError extends Error {
  readonly code: ProviderProductPublicationErrorCode;

  constructor(code: ProviderProductPublicationErrorCode, message: string) {
    super(message);
    this.name = "ProviderProductPublicationError";
    this.code = code;
  }
}

export function toSafeProviderProductPublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ProviderProductPublicationError) {
    return error;
  }

  return new ProviderProductPublicationError("repository-error", message);
}
