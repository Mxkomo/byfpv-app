import {
  ComponentPublicationDomainError,
  ComponentPublicationError,
  type ComponentPublicationErrorCode,
} from "../component-publication/component-publication-errors";

export type MotorPublicationErrorCode =
  | "invalid-input"
  | "provider-product-not-found"
  | "review-not-approved"
  | "unsupported-category"
  | "ambiguous-provider-product"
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

export class MotorPublicationError extends ComponentPublicationDomainError {
  readonly code: MotorPublicationErrorCode;

  constructor(code: MotorPublicationErrorCode, message: string) {
    super(message);
    this.name = "MotorPublicationError";
    this.code = code;
  }
}

const MOTOR_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE =
  "Produit fournisseur introuvable.";

export function createMotorPublicationProviderProductNotFoundError() {
  return new MotorPublicationError(
    "provider-product-not-found",
    MOTOR_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE,
  );
}

export function toSafeMotorPublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (
    error instanceof MotorPublicationError ||
    error instanceof ComponentPublicationError
  ) {
    return error;
  }

  return new MotorPublicationError("repository-error", message);
}

export function toMotorPublicationError(error: unknown) {
  if (error instanceof MotorPublicationError) {
    return error;
  }

  if (error instanceof ComponentPublicationError) {
    if (error.code === "provider-product-not-found") {
      return createMotorPublicationProviderProductNotFoundError();
    }

    return new MotorPublicationError(
      toMotorPublicationErrorCode(error.code),
      motorPublicationMessageForComponentError(error.code),
    );
  }

  return new MotorPublicationError(
    "repository-error",
    "Publication moteur impossible.",
  );
}

function toMotorPublicationErrorCode(
  code: ComponentPublicationErrorCode,
): MotorPublicationErrorCode {
  switch (code) {
    case "invalid-input":
      return "invalid-input";
    case "provider-product-not-found":
      return "provider-product-not-found";
    case "publication-already-linked":
      return "publication-already-linked";
    case "publication-already-published":
      return "publication-already-published";
    case "publication-withdrawn":
      return "publication-withdrawn";
    case "invalid-publication-state":
      return "invalid-publication-state";
    case "public-category-not-found":
      return "public-category-not-found";
    case "stale-structured-source-revision":
      return "stale-structured-source-revision";
    case "slug-conflict":
      return "slug-conflict";
    case "public-component-insert-failed":
      return "public-component-insert-failed";
    case "publication-foundation-failed":
      return "publication-foundation-failed";
    case "repository-error":
      return "repository-error";
  }
}

function motorPublicationMessageForComponentError(
  code: ComponentPublicationErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de publication moteur invalide.";
    case "provider-product-not-found":
      return MOTOR_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE;
    case "publication-already-linked":
      return "Une liaison composant public existe déjà.";
    case "publication-already-published":
      return "Le produit fournisseur est déjà publié.";
    case "publication-withdrawn":
      return "La republication d'une publication retirée n'est pas supportée.";
    case "invalid-publication-state":
      return "État de publication fournisseur incohérent.";
    case "public-category-not-found":
      return "Catégorie publique motor introuvable.";
    case "stale-structured-source-revision":
      return "Les données techniques ont changé. Recalculez l’aperçu.";
    case "slug-conflict":
      return "Un composant public utilise déjà ce slug.";
    case "public-component-insert-failed":
      return "Création du composant public impossible.";
    case "publication-foundation-failed":
      return "Publication moteur impossible.";
    case "repository-error":
      return "Publication moteur impossible.";
  }
}
