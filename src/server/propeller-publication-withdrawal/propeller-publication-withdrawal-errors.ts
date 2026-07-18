import {
  ComponentPublicationWithdrawalError,
  type ComponentPublicationWithdrawalErrorCode,
} from "../component-publication-withdrawal";

export type PropellerPublicationWithdrawalErrorCode =
  | "invalid-input"
  | "invalid-withdrawal-reason"
  | "withdrawal-confirmation-required"
  | "not-found"
  | "publication-not-found"
  | "publication-not-published"
  | "publication-component-link-missing"
  | "public-component-not-found"
  | "public-component-not-propeller"
  | "public-component-already-withdrawn-inconsistent"
  | "publication-withdrawal-state-inconsistent"
  | "repository-error";

export class PropellerPublicationWithdrawalError extends Error {
  readonly code: PropellerPublicationWithdrawalErrorCode;

  constructor(code: PropellerPublicationWithdrawalErrorCode, message: string) {
    super(message);
    this.name = "PropellerPublicationWithdrawalError";
    this.code = code;
  }
}

export function toSafePropellerPublicationWithdrawalRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof PropellerPublicationWithdrawalError) {
    return error;
  }

  return new PropellerPublicationWithdrawalError("repository-error", message);
}

export function toPropellerPublicationWithdrawalError(error: unknown) {
  if (error instanceof PropellerPublicationWithdrawalError) {
    return error;
  }

  if (error instanceof ComponentPublicationWithdrawalError) {
    return new PropellerPublicationWithdrawalError(
      toPropellerPublicationWithdrawalErrorCode(error.code),
      propellerWithdrawalMessageForComponentError(error.code),
    );
  }

  return new PropellerPublicationWithdrawalError(
    "repository-error",
    "Retrait impossible.",
  );
}

function toPropellerPublicationWithdrawalErrorCode(
  code: ComponentPublicationWithdrawalErrorCode,
): PropellerPublicationWithdrawalErrorCode {
  switch (code) {
    case "invalid-input":
      return "invalid-input";
    case "provider-product-not-found":
      return "not-found";
    case "publication-not-found":
      return "publication-not-found";
    case "publication-not-linked":
      return "publication-component-link-missing";
    case "unsupported-category":
      return "public-component-not-propeller";
    case "publication-not-published":
      return "publication-not-published";
    case "invalid-publication-state":
      return "publication-withdrawal-state-inconsistent";
    case "public-component-not-found":
      return "public-component-not-found";
    case "invalid-component-state":
      return "public-component-already-withdrawn-inconsistent";
    case "publication-foundation-failed":
    case "repository-error":
    case "invalid-database-data":
      return "repository-error";
  }
}

function propellerWithdrawalMessageForComponentError(
  code: ComponentPublicationWithdrawalErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de retrait invalide.";
    case "provider-product-not-found":
      return "Produit fournisseur introuvable.";
    case "publication-not-found":
      return "Publication fournisseur introuvable.";
    case "publication-not-linked":
      return "Liaison composant public manquante.";
    case "unsupported-category":
      return "Le composant public n'est pas une hélice.";
    case "publication-not-published":
      return "La publication n'est pas publiée.";
    case "invalid-publication-state":
      return "Publication retirée avec composant actif.";
    case "public-component-not-found":
      return "Composant public introuvable.";
    case "invalid-component-state":
      return "Composant déjà retiré alors que la publication est publiée.";
    case "publication-foundation-failed":
    case "repository-error":
    case "invalid-database-data":
      return "Retrait de publication impossible.";
  }
}
