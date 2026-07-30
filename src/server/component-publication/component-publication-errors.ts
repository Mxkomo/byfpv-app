export type ComponentPublicationErrorCode =
  | "invalid-input"
  | "provider-product-not-found"
  | "publication-already-linked"
  | "publication-already-published"
  | "publication-withdrawn"
  | "invalid-publication-state"
  | "public-category-not-found"
  | "stale-structured-source-revision"
  | "slug-conflict"
  | "public-component-insert-failed"
  | "publication-foundation-failed"
  | "repository-error";

export abstract class ComponentPublicationDomainError extends Error {
  abstract readonly code: string;
}

export class ComponentPublicationError extends ComponentPublicationDomainError {
  readonly code: ComponentPublicationErrorCode;

  constructor(code: ComponentPublicationErrorCode, message: string) {
    super(message);
    this.name = "ComponentPublicationError";
    this.code = code;
  }
}

export function toSafeComponentPublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ComponentPublicationDomainError) {
    return error;
  }

  return new ComponentPublicationError("repository-error", message);
}
