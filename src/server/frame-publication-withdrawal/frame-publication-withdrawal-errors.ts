import {
  ComponentPublicationWithdrawalError,
  type ComponentPublicationWithdrawalErrorCode,
} from "../component-publication-withdrawal";

export type FramePublicationWithdrawalErrorCode =
  ComponentPublicationWithdrawalErrorCode;

export class FramePublicationWithdrawalError extends ComponentPublicationWithdrawalError {
  readonly code: FramePublicationWithdrawalErrorCode;

  constructor(code: FramePublicationWithdrawalErrorCode, message: string) {
    super(code, message);
    this.name = "FramePublicationWithdrawalError";
    this.code = code;
  }
}

export function toSafeFramePublicationWithdrawalRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof FramePublicationWithdrawalError) {
    return error;
  }

  return new FramePublicationWithdrawalError("repository-error", message);
}

export function toFramePublicationWithdrawalError(error: unknown) {
  if (error instanceof FramePublicationWithdrawalError) {
    return error;
  }

  if (error instanceof ComponentPublicationWithdrawalError) {
    return new FramePublicationWithdrawalError(
      error.code,
      frameWithdrawalMessageForComponentError(error.code),
    );
  }

  return new FramePublicationWithdrawalError(
    "repository-error",
    "Retrait frame impossible.",
  );
}

function frameWithdrawalMessageForComponentError(
  code: ComponentPublicationWithdrawalErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de retrait frame invalide.";
    case "provider-product-not-found":
      return "Produit fournisseur introuvable.";
    case "publication-not-found":
      return "Publication fournisseur introuvable.";
    case "publication-not-linked":
      return "Publication fournisseur non liée à un composant public.";
    case "unsupported-category":
      return "Le composant public n'est pas une frame.";
    case "publication-not-published":
      return "La publication frame n'est pas publiée.";
    case "invalid-publication-state":
      return "État de retrait frame incohérent.";
    case "public-component-not-found":
      return "Composant public introuvable.";
    case "invalid-component-state":
      return "Composant public frame incohérent.";
    case "publication-foundation-failed":
      return "Retrait de publication frame impossible.";
    case "repository-error":
      return "Retrait frame impossible.";
    case "invalid-database-data":
      return "Données de retrait frame incohérentes.";
  }
}
