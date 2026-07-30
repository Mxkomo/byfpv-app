import {
  ComponentPublicationDomainError,
  ComponentPublicationError,
  type ComponentPublicationErrorCode,
} from "../component-publication/component-publication-errors";

export type FramePublicationErrorCode =
  | "invalid-input"
  | "provider-product-not-found"
  | "review-not-approved"
  | "unsupported-category"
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

export class FramePublicationError extends ComponentPublicationDomainError {
  readonly code: FramePublicationErrorCode;

  constructor(code: FramePublicationErrorCode, message: string) {
    super(message);
    this.name = "FramePublicationError";
    this.code = code;
  }
}

const FRAME_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE =
  "Produit fournisseur introuvable.";

export function createFramePublicationProviderProductNotFoundError() {
  return new FramePublicationError(
    "provider-product-not-found",
    FRAME_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE,
  );
}

export function toSafeFramePublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ComponentPublicationDomainError) {
    return error;
  }

  return new FramePublicationError("repository-error", message);
}

export function toFramePublicationError(error: unknown) {
  if (error instanceof FramePublicationError) {
    return error;
  }

  if (error instanceof ComponentPublicationError) {
    if (error.code === "provider-product-not-found") {
      return createFramePublicationProviderProductNotFoundError();
    }

    return new FramePublicationError(
      toFramePublicationErrorCode(error.code),
      framePublicationMessageForComponentError(error.code),
    );
  }

  return new FramePublicationError(
    "repository-error",
    "Publication frame impossible.",
  );
}

function toFramePublicationErrorCode(
  code: ComponentPublicationErrorCode,
): FramePublicationErrorCode {
  return code;
}

function framePublicationMessageForComponentError(
  code: ComponentPublicationErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de publication frame invalide.";
    case "provider-product-not-found":
      return FRAME_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE;
    case "publication-already-linked":
      return "Une liaison composant public existe déjà.";
    case "publication-already-published":
      return "Le produit fournisseur est déjà publié.";
    case "publication-withdrawn":
      return "La republication d'une publication retirée n'est pas supportée.";
    case "invalid-publication-state":
      return "État de publication fournisseur incohérent.";
    case "public-category-not-found":
      return "Catégorie publique frame introuvable.";
    case "stale-structured-source-revision":
      return "Les données techniques ont changé. Recalculez l’aperçu.";
    case "slug-conflict":
      return "Un composant public utilise déjà ce slug.";
    case "public-component-insert-failed":
      return "Création du composant public frame impossible.";
    case "publication-foundation-failed":
      return "Publication frame impossible.";
    case "repository-error":
      return "Publication frame impossible.";
  }
}
