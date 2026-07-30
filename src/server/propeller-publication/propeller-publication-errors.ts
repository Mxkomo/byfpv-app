import {
  ComponentPublicationDomainError,
  ComponentPublicationError,
  type ComponentPublicationErrorCode,
} from "../component-publication/component-publication-errors";

export type PropellerPublicationErrorCode =
  | "invalid-input"
  | "not-found"
  | "publication-not-ready"
  | "publication-quality-blocked"
  | "publication-quality-warning-unacknowledged"
  | "invalid-quality-acknowledgement"
  | "public-category-not-found"
  | "stale-structured-source-revision"
  | "slug-conflict"
  | "already-published"
  | "withdrawn-republication-not-supported"
  | "existing-component-link"
  | "repository-error"
  | "invalid-database-data";

export class PropellerPublicationError extends ComponentPublicationDomainError {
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
  if (
    error instanceof PropellerPublicationError ||
    error instanceof ComponentPublicationError
  ) {
    return error;
  }

  return new PropellerPublicationError("repository-error", message);
}

export function toPropellerPublicationError(error: unknown) {
  if (error instanceof PropellerPublicationError) {
    return error;
  }

  if (error instanceof ComponentPublicationError) {
    return new PropellerPublicationError(
      toPropellerPublicationErrorCode(error.code),
      propellerPublicationMessageForComponentError(error.code),
    );
  }

  return new PropellerPublicationError(
    "repository-error",
    "Publication propeller impossible.",
  );
}

function toPropellerPublicationErrorCode(
  code: ComponentPublicationErrorCode,
): PropellerPublicationErrorCode {
  switch (code) {
    case "invalid-input":
      return "invalid-input";
    case "provider-product-not-found":
      return "not-found";
    case "publication-already-linked":
      return "existing-component-link";
    case "publication-already-published":
      return "already-published";
    case "publication-withdrawn":
      return "withdrawn-republication-not-supported";
    case "invalid-publication-state":
      return "repository-error";
    case "public-category-not-found":
      return "public-category-not-found";
    case "stale-structured-source-revision":
      return "stale-structured-source-revision";
    case "slug-conflict":
      return "slug-conflict";
    case "public-component-insert-failed":
    case "publication-foundation-failed":
    case "repository-error":
      return "repository-error";
  }
}

function propellerPublicationMessageForComponentError(
  code: ComponentPublicationErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de publication propeller invalide.";
    case "provider-product-not-found":
      return "Produit fournisseur introuvable.";
    case "publication-already-linked":
      return "Une liaison composant public existe déjà.";
    case "publication-already-published":
      return "Le produit fournisseur est déjà publié.";
    case "publication-withdrawn":
      return "La republication d'une publication retirée n'est pas supportée.";
    case "public-category-not-found":
      return "Catégorie publique propeller introuvable.";
    case "stale-structured-source-revision":
      return "Les données techniques ont changé. Recalculez l’aperçu.";
    case "slug-conflict":
      return "Un composant public utilise déjà ce slug.";
    case "invalid-publication-state":
    case "public-component-insert-failed":
    case "publication-foundation-failed":
    case "repository-error":
      return "Publication propeller impossible.";
  }
}
