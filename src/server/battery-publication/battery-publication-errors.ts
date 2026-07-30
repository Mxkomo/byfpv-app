import {
  ComponentPublicationDomainError,
  ComponentPublicationError,
  type ComponentPublicationErrorCode,
} from "../component-publication/component-publication-errors";

export type BatteryPublicationErrorCode =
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

export class BatteryPublicationError extends ComponentPublicationDomainError {
  readonly code: BatteryPublicationErrorCode;

  constructor(code: BatteryPublicationErrorCode, message: string) {
    super(message);
    this.name = "BatteryPublicationError";
    this.code = code;
  }
}

const BATTERY_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE =
  "Produit fournisseur introuvable.";

export function createBatteryPublicationProviderProductNotFoundError() {
  return new BatteryPublicationError(
    "provider-product-not-found",
    BATTERY_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE,
  );
}

export function toSafeBatteryPublicationRepositoryError(
  error: unknown,
  message: string,
) {
  if (
    error instanceof BatteryPublicationError ||
    error instanceof ComponentPublicationError
  ) {
    return error;
  }

  return new BatteryPublicationError("repository-error", message);
}

export function toBatteryPublicationError(error: unknown) {
  if (error instanceof BatteryPublicationError) {
    return error;
  }

  if (error instanceof ComponentPublicationError) {
    if (error.code === "provider-product-not-found") {
      return createBatteryPublicationProviderProductNotFoundError();
    }

    return new BatteryPublicationError(
      toBatteryPublicationErrorCode(error.code),
      batteryPublicationMessageForComponentError(error.code),
    );
  }

  return new BatteryPublicationError(
    "repository-error",
    "Publication batterie impossible.",
  );
}

function toBatteryPublicationErrorCode(
  code: ComponentPublicationErrorCode,
): BatteryPublicationErrorCode {
  return code;
}

function batteryPublicationMessageForComponentError(
  code: ComponentPublicationErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de publication batterie invalide.";
    case "provider-product-not-found":
      return BATTERY_PROVIDER_PRODUCT_NOT_FOUND_MESSAGE;
    case "publication-already-linked":
      return "Une liaison composant public existe déjà.";
    case "publication-already-published":
      return "Le produit fournisseur est déjà publié.";
    case "publication-withdrawn":
      return "La republication d'une publication retirée n'est pas supportée.";
    case "invalid-publication-state":
      return "État de publication fournisseur incohérent.";
    case "public-category-not-found":
      return "Catégorie publique battery introuvable.";
    case "stale-structured-source-revision":
      return "Les données techniques ont changé. Recalculez l’aperçu.";
    case "slug-conflict":
      return "Un composant public utilise déjà ce slug.";
    case "public-component-insert-failed":
      return "Création du composant public batterie impossible.";
    case "publication-foundation-failed":
    case "repository-error":
      return "Publication batterie impossible.";
  }
}
