import {
  ComponentPublicationWithdrawalError,
  type ComponentPublicationWithdrawalErrorCode,
} from "../component-publication-withdrawal";

export type FlightControllerPublicationWithdrawalErrorCode =
  ComponentPublicationWithdrawalErrorCode;

export class FlightControllerPublicationWithdrawalError extends ComponentPublicationWithdrawalError {
  readonly code: FlightControllerPublicationWithdrawalErrorCode;

  constructor(
    code: FlightControllerPublicationWithdrawalErrorCode,
    message: string,
  ) {
    super(code, message);
    this.name = "FlightControllerPublicationWithdrawalError";
    this.code = code;
  }
}

export function toFlightControllerPublicationWithdrawalError(error: unknown) {
  if (error instanceof FlightControllerPublicationWithdrawalError) {
    return error;
  }

  if (error instanceof ComponentPublicationWithdrawalError) {
    return new FlightControllerPublicationWithdrawalError(
      error.code,
      flightControllerWithdrawalMessageForComponentError(error.code),
    );
  }

  return new FlightControllerPublicationWithdrawalError(
    "repository-error",
    "Retrait du contrôleur de vol impossible.",
  );
}

function flightControllerWithdrawalMessageForComponentError(
  code: ComponentPublicationWithdrawalErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de retrait du contrôleur de vol invalide.";
    case "provider-product-not-found":
      return "Produit fournisseur introuvable.";
    case "publication-not-found":
      return "Publication fournisseur introuvable.";
    case "publication-not-linked":
      return "Publication fournisseur non liée à un composant public.";
    case "unsupported-category":
      return "Le composant public n'est pas un contrôleur de vol.";
    case "publication-not-published":
      return "La publication du contrôleur de vol n'est pas publiée.";
    case "invalid-publication-state":
      return "État de retrait du contrôleur de vol incohérent.";
    case "public-component-not-found":
      return "Composant public introuvable.";
    case "invalid-component-state":
      return "Composant public contrôleur de vol incohérent.";
    case "publication-foundation-failed":
      return "Retrait de publication du contrôleur de vol impossible.";
    case "repository-error":
      return "Retrait du contrôleur de vol impossible.";
    case "invalid-database-data":
      return "Données de retrait du contrôleur de vol incohérentes.";
  }
}
