export const FC_ESC_STACK_PUBLICATION_REPOSITORY_ERROR_CODES = [
  "invalid-input",
  "provider-product-not-found",
  "stale-structured-source-revision",
  "publication-target-conflict",
  "publication-withdrawn",
  "invalid-publication-state",
  "bundle-slug-conflict",
  "invalid-bundle-persistence",
  "publication-persistence-failed",
  "repository-error",
] as const;

export type FcEscStackPublicationRepositoryErrorCode =
  (typeof FC_ESC_STACK_PUBLICATION_REPOSITORY_ERROR_CODES)[number];

export class FcEscStackPublicationRepositoryError extends Error {
  readonly code: FcEscStackPublicationRepositoryErrorCode;

  constructor(code: FcEscStackPublicationRepositoryErrorCode, message: string) {
    super(message);
    this.name = "FcEscStackPublicationRepositoryError";
    this.code = code;
  }
}

function hasPostgresIdentity(
  error: unknown,
): error is { code?: unknown; constraint?: unknown } {
  return typeof error === "object" && error !== null;
}

export function isFcEscStackBundleSlugConflict(error: unknown) {
  return (
    hasPostgresIdentity(error) &&
    error.code === "23505" &&
    error.constraint === "component_bundles_slug_key"
  );
}

export function isFcEscStackMemberConstraintViolation(error: unknown) {
  if (!hasPostgresIdentity(error)) return false;

  return (
    (error.code === "23514" &&
      (error.constraint === "component_bundles_exact_members_check" ||
        error.constraint === "component_bundle_items_exact_members_check")) ||
    (error.code === "23505" &&
      error.constraint === "component_bundle_items_pkey")
  );
}

export function toSafeFcEscStackPublicationRepositoryError(error: unknown) {
  if (error instanceof FcEscStackPublicationRepositoryError) return error;

  if (isFcEscStackBundleSlugConflict(error)) {
    return new FcEscStackPublicationRepositoryError(
      "bundle-slug-conflict",
      "Une stack publique utilise déjà ce slug.",
    );
  }

  if (isFcEscStackMemberConstraintViolation(error)) {
    return new FcEscStackPublicationRepositoryError(
      "invalid-bundle-persistence",
      "Les membres de la stack publique sont invalides.",
    );
  }

  return new FcEscStackPublicationRepositoryError(
    "repository-error",
    "Transaction de publication de la stack impossible.",
  );
}
