import {
  ComponentPublicationWithdrawalError,
  type ComponentPublicationWithdrawalErrorCode,
} from "../component-publication-withdrawal";

export type EscPublicationWithdrawalErrorCode =
  ComponentPublicationWithdrawalErrorCode;

export class EscPublicationWithdrawalError extends ComponentPublicationWithdrawalError {
  readonly code: EscPublicationWithdrawalErrorCode;

  constructor(code: EscPublicationWithdrawalErrorCode, message: string) {
    super(code, message);
    this.name = "EscPublicationWithdrawalError";
    this.code = code;
  }
}

export function toEscPublicationWithdrawalError(error: unknown) {
  if (error instanceof EscPublicationWithdrawalError) {
    return error;
  }

  if (error instanceof ComponentPublicationWithdrawalError) {
    return new EscPublicationWithdrawalError(
      error.code,
      escWithdrawalMessageForComponentError(error.code),
    );
  }

  return new EscPublicationWithdrawalError(
    "repository-error",
    "Retrait ESC impossible.",
  );
}

function escWithdrawalMessageForComponentError(
  code: ComponentPublicationWithdrawalErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de retrait ESC invalide.";
    case "provider-product-not-found":
      return "Produit fournisseur introuvable.";
    case "publication-not-found":
      return "Publication fournisseur introuvable.";
    case "publication-not-linked":
      return "Publication fournisseur non liée à un composant public.";
    case "unsupported-category":
      return "Le composant public n'est pas un ESC.";
    case "publication-not-published":
      return "La publication ESC n'est pas publiée.";
    case "invalid-publication-state":
      return "État de retrait ESC incohérent.";
    case "public-component-not-found":
      return "Composant public introuvable.";
    case "invalid-component-state":
      return "Composant public ESC incohérent.";
    case "publication-foundation-failed":
      return "Retrait de publication ESC impossible.";
    case "repository-error":
      return "Retrait ESC impossible.";
    case "invalid-database-data":
      return "Données de retrait ESC incohérentes.";
  }
}
