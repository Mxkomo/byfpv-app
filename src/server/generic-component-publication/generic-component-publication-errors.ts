import {
  ComponentPublicationDomainError,
  ComponentPublicationError,
  type ComponentPublicationErrorCode,
} from "../component-publication/component-publication-errors";

export type GenericPublicationErrorCode =
  | "invalid-input"
  | "provider-product-not-found"
  | "review-not-approved"
  | "unsupported-category"
  | "unsupported-version"
  | "draft-not-ready"
  | "quality-blocked"
  | "quality-warning-unacknowledged"
  | "stale-quality-acknowledgement"
  | "public-category-not-found"
  | "stale-structured-source-revision"
  | "slug-conflict"
  | "publication-already-linked"
  | "publication-already-published"
  | "publication-withdrawn"
  | "invalid-publication-state"
  | "public-component-insert-failed"
  | "publication-foundation-failed"
  | "repository-error"
  | "invalid-database-data";

export class GenericPublicationError extends ComponentPublicationDomainError {
  readonly code: GenericPublicationErrorCode;
  readonly categoryDisplayName: string;

  constructor(
    code: GenericPublicationErrorCode,
    message: string,
    categoryDisplayName: string,
  ) {
    super(message);
    this.name = "GenericPublicationError";
    this.code = code;
    this.categoryDisplayName = categoryDisplayName;
  }
}

export function createGenericPublicationProviderProductNotFoundError(
  categoryDisplayName: string,
) {
  return new GenericPublicationError(
    "provider-product-not-found",
    "Produit fournisseur introuvable.",
    categoryDisplayName,
  );
}

export function toSafeGenericPublicationRepositoryError(
  categoryDisplayName: string,
  error: unknown,
  message: string,
) {
  if (
    error instanceof GenericPublicationError ||
    error instanceof ComponentPublicationError
  ) {
    return error;
  }

  return new GenericPublicationError("repository-error", message, categoryDisplayName);
}

function messageForComponentError(
  code: ComponentPublicationErrorCode,
  categoryDisplayName: string,
) {
  switch (code) {
    case "invalid-input":
      return `Entrée de publication ${categoryDisplayName} invalide.`;
    case "provider-product-not-found":
      return "Produit fournisseur introuvable.";
    case "publication-already-linked":
      return "Une liaison composant public existe déjà.";
    case "publication-already-published":
      return "Le produit fournisseur est déjà publié.";
    case "publication-withdrawn":
      return "La republication d'une publication retirée n'est pas supportée.";
    case "invalid-publication-state":
      return "État de publication fournisseur incohérent.";
    case "public-category-not-found":
      return `Catégorie publique ${categoryDisplayName} introuvable.`;
    case "stale-structured-source-revision":
      return "Les données techniques ont changé. Recalculez l’aperçu.";
    case "slug-conflict":
      return "Un composant public utilise déjà ce slug.";
    case "public-component-insert-failed":
      return `Création du composant public ${categoryDisplayName} impossible.`;
    case "publication-foundation-failed":
    case "repository-error":
      return `Publication ${categoryDisplayName} impossible.`;
  }
}

export function toGenericPublicationError(
  categoryDisplayName: string,
  error: unknown,
) {
  if (error instanceof GenericPublicationError) {
    return error;
  }

  if (error instanceof ComponentPublicationError) {
    if (error.code === "provider-product-not-found") {
      return createGenericPublicationProviderProductNotFoundError(
        categoryDisplayName,
      );
    }

    return new GenericPublicationError(
      error.code,
      messageForComponentError(error.code, categoryDisplayName),
      categoryDisplayName,
    );
  }

  return new GenericPublicationError(
    "repository-error",
    `Publication ${categoryDisplayName} impossible.`,
    categoryDisplayName,
  );
}
