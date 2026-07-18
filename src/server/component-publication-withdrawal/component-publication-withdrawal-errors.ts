export type ComponentPublicationWithdrawalErrorCode =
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

export class ComponentPublicationWithdrawalError extends Error {
  readonly code: ComponentPublicationWithdrawalErrorCode;

  constructor(code: ComponentPublicationWithdrawalErrorCode, message: string) {
    super(message);
    this.name = "ComponentPublicationWithdrawalError";
    this.code = code;
  }
}

export function toSafeComponentPublicationWithdrawalRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ComponentPublicationWithdrawalError) {
    return error;
  }

  return new ComponentPublicationWithdrawalError("repository-error", message);
}
