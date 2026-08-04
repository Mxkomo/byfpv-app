import {
  ComponentPublicationDomainError,
  ComponentPublicationError,
  type ComponentPublicationErrorCode,
} from "../component-publication/component-publication-errors";

export type FpvCameraPublicationErrorCode =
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

export class FpvCameraPublicationError extends ComponentPublicationDomainError {
  readonly code: FpvCameraPublicationErrorCode;

  constructor(code: FpvCameraPublicationErrorCode, message: string) {
    super(message);
    this.name = "FpvCameraPublicationError";
    this.code = code;
  }
}

const FPV_CAMERA_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE =
  "Produit fournisseur introuvable.";

export function createFpvCameraPublicationProviderProductNotFoundError() {
  return new FpvCameraPublicationError(
    "provider-product-not-found",
    FPV_CAMERA_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE,
  );
}

export function toSafeFpvCameraPublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (
    error instanceof FpvCameraPublicationError ||
    error instanceof ComponentPublicationError
  ) {
    return error;
  }

  return new FpvCameraPublicationError("repository-error", message);
}

export function toFpvCameraPublicationError(error: unknown) {
  if (error instanceof FpvCameraPublicationError) {
    return error;
  }

  if (error instanceof ComponentPublicationError) {
    if (error.code === "provider-product-not-found") {
      return createFpvCameraPublicationProviderProductNotFoundError();
    }

    return new FpvCameraPublicationError(
      toFpvCameraPublicationErrorCode(error.code),
      fpvCameraPublicationMessageForComponentError(error.code),
    );
  }

  return new FpvCameraPublicationError(
    "repository-error",
    "Publication caméra FPV impossible.",
  );
}

function toFpvCameraPublicationErrorCode(
  code: ComponentPublicationErrorCode,
): FpvCameraPublicationErrorCode {
  return code;
}

function fpvCameraPublicationMessageForComponentError(
  code: ComponentPublicationErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de publication caméra FPV invalide.";
    case "provider-product-not-found":
      return FPV_CAMERA_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE;
    case "publication-already-linked":
      return "Une liaison composant public existe déjà.";
    case "publication-already-published":
      return "Le produit fournisseur est déjà publié.";
    case "publication-withdrawn":
      return "La republication d'une publication retirée n'est pas supportée.";
    case "invalid-publication-state":
      return "État de publication fournisseur incohérent.";
    case "public-category-not-found":
      return "Catégorie publique fpv-camera introuvable.";
    case "stale-structured-source-revision":
      return "Les données techniques ont changé. Recalculez l’aperçu.";
    case "slug-conflict":
      return "Un composant public utilise déjà ce slug.";
    case "public-component-insert-failed":
      return "Création du composant public caméra FPV impossible.";
    case "publication-foundation-failed":
    case "repository-error":
      return "Publication caméra FPV impossible.";
  }
}
