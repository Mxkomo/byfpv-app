import {
  ComponentPublicationDomainError,
  ComponentPublicationError,
  type ComponentPublicationErrorCode,
} from "../component-publication/component-publication-errors";

export type FlightControllerPublicationErrorCode =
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

export class FlightControllerPublicationError extends ComponentPublicationDomainError {
  readonly code: FlightControllerPublicationErrorCode;

  constructor(code: FlightControllerPublicationErrorCode, message: string) {
    super(message);
    this.name = "FlightControllerPublicationError";
    this.code = code;
  }
}

const NOT_FOUND_MESSAGE = "Produit fournisseur introuvable.";

export function createFlightControllerPublicationProviderProductNotFoundError() {
  return new FlightControllerPublicationError(
    "provider-product-not-found",
    NOT_FOUND_MESSAGE,
  );
}

export function toSafeFlightControllerPublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (
    error instanceof FlightControllerPublicationError ||
    error instanceof ComponentPublicationError
  ) {
    return error;
  }

  return new FlightControllerPublicationError("repository-error", message);
}

export function toFlightControllerPublicationError(error: unknown) {
  if (error instanceof FlightControllerPublicationError) return error;
  if (error instanceof ComponentPublicationError) {
    if (error.code === "provider-product-not-found") {
      return createFlightControllerPublicationProviderProductNotFoundError();
    }
    return new FlightControllerPublicationError(
      error.code,
      messageForComponentError(error.code),
    );
  }
  return new FlightControllerPublicationError(
    "repository-error",
    "Publication du contrôleur de vol impossible.",
  );
}

function messageForComponentError(code: ComponentPublicationErrorCode) {
  switch (code) {
    case "invalid-input":
      return "Entrée de publication du contrôleur de vol invalide.";
    case "provider-product-not-found":
      return NOT_FOUND_MESSAGE;
    case "publication-already-linked":
      return "Une liaison composant public existe déjà.";
    case "publication-already-published":
      return "Le produit fournisseur est déjà publié.";
    case "publication-withdrawn":
      return "La republication d'une publication retirée n'est pas supportée.";
    case "invalid-publication-state":
      return "État de publication fournisseur incohérent.";
    case "public-category-not-found":
      return "Catégorie publique contrôleur de vol introuvable.";
    case "stale-structured-source-revision":
      return "Les données techniques ont changé. Recalculez l’aperçu.";
    case "slug-conflict":
      return "Un composant public utilise déjà ce slug.";
    case "public-component-insert-failed":
      return "Création du contrôleur de vol public impossible.";
    case "publication-foundation-failed":
    case "repository-error":
      return "Publication du contrôleur de vol impossible.";
  }
}
