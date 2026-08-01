export type ProviderProductStructuredSpecSourceErrorCode =
  | "invalid-input"
  | "stale-source"
  | "provider-product-not-found"
  | "repository-error";

export class ProviderProductStructuredSpecSourceError extends Error {
  constructor(
    readonly code: ProviderProductStructuredSpecSourceErrorCode,
    message: string,
    readonly issues: readonly Readonly<{ field: string; code: string }>[] = [],
  ) {
    super(message);
    this.name = "ProviderProductStructuredSpecSourceError";
  }
}

export function toSafeProviderProductStructuredSpecSourceRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ProviderProductStructuredSpecSourceError) return error;
  return new ProviderProductStructuredSpecSourceError("repository-error", message);
}
