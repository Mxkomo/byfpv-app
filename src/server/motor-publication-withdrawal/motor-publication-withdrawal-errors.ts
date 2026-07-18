import {
  ComponentPublicationWithdrawalError,
  type ComponentPublicationWithdrawalErrorCode,
} from "../component-publication-withdrawal";

export type MotorPublicationWithdrawalErrorCode =
  | "invalid-input"
  | "provider-product-not-found"
  | "publication-not-found"
  | "publication-not-linked"
  | "unsupported-category"
  | "publication-not-published"
  | "invalid-publication-state"
  | "public-component-not-found"
  | "invalid-component-state"
  | "publication-foundation-failed"
  | "repository-error"
  | "invalid-database-data";

export class MotorPublicationWithdrawalError extends Error {
  readonly code: MotorPublicationWithdrawalErrorCode;

  constructor(code: MotorPublicationWithdrawalErrorCode, message: string) {
    super(message);
    this.name = "MotorPublicationWithdrawalError";
    this.code = code;
  }
}

export function toSafeMotorPublicationWithdrawalRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof MotorPublicationWithdrawalError) {
    return error;
  }

  return new MotorPublicationWithdrawalError("repository-error", message);
}

export function toMotorPublicationWithdrawalError(error: unknown) {
  if (error instanceof MotorPublicationWithdrawalError) {
    return error;
  }

  if (error instanceof ComponentPublicationWithdrawalError) {
    return new MotorPublicationWithdrawalError(
      toMotorPublicationWithdrawalErrorCode(error.code),
      motorWithdrawalMessageForComponentError(error.code),
    );
  }

  return new MotorPublicationWithdrawalError(
    "repository-error",
    "Retrait moteur impossible.",
  );
}

function toMotorPublicationWithdrawalErrorCode(
  code: ComponentPublicationWithdrawalErrorCode,
): MotorPublicationWithdrawalErrorCode {
  return code;
}

function motorWithdrawalMessageForComponentError(
  code: ComponentPublicationWithdrawalErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de retrait moteur invalide.";
    case "provider-product-not-found":
      return "Produit fournisseur introuvable.";
    case "publication-not-found":
      return "Publication fournisseur introuvable.";
    case "publication-not-linked":
      return "Publication fournisseur non liée à un composant public.";
    case "unsupported-category":
      return "Le composant public n'est pas un moteur.";
    case "publication-not-published":
      return "La publication moteur n'est pas publiée.";
    case "invalid-publication-state":
      return "État de retrait moteur incohérent.";
    case "public-component-not-found":
      return "Composant public introuvable.";
    case "invalid-component-state":
      return "Composant public moteur incohérent.";
    case "publication-foundation-failed":
      return "Retrait de publication moteur impossible.";
    case "repository-error":
      return "Retrait moteur impossible.";
    case "invalid-database-data":
      return "Données de retrait moteur incohérentes.";
  }
}
