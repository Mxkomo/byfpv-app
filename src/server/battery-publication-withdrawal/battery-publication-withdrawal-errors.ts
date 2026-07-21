import {
  ComponentPublicationWithdrawalError,
  type ComponentPublicationWithdrawalErrorCode,
} from "../component-publication-withdrawal";

export type BatteryPublicationWithdrawalErrorCode =
  ComponentPublicationWithdrawalErrorCode;

export class BatteryPublicationWithdrawalError extends ComponentPublicationWithdrawalError {
  readonly code: BatteryPublicationWithdrawalErrorCode;

  constructor(code: BatteryPublicationWithdrawalErrorCode, message: string) {
    super(code, message);
    this.name = "BatteryPublicationWithdrawalError";
    this.code = code;
  }
}

export function toBatteryPublicationWithdrawalError(error: unknown) {
  if (error instanceof BatteryPublicationWithdrawalError) {
    return error;
  }

  if (error instanceof ComponentPublicationWithdrawalError) {
    return new BatteryPublicationWithdrawalError(
      error.code,
      batteryWithdrawalMessageForComponentError(error.code),
    );
  }

  return new BatteryPublicationWithdrawalError(
    "repository-error",
    "Retrait batterie impossible.",
  );
}

function batteryWithdrawalMessageForComponentError(
  code: ComponentPublicationWithdrawalErrorCode,
) {
  switch (code) {
    case "invalid-input":
      return "Entrée de retrait batterie invalide.";
    case "provider-product-not-found":
      return "Produit fournisseur introuvable.";
    case "publication-not-found":
      return "Publication fournisseur introuvable.";
    case "publication-not-linked":
      return "Publication fournisseur non liée à un composant public.";
    case "unsupported-category":
      return "Le composant public n'est pas une batterie.";
    case "publication-not-published":
      return "La publication batterie n'est pas publiée.";
    case "invalid-publication-state":
      return "État de retrait batterie incohérent.";
    case "public-component-not-found":
      return "Composant public introuvable.";
    case "invalid-component-state":
      return "Composant public batterie incohérent.";
    case "publication-foundation-failed":
      return "Retrait de publication batterie impossible.";
    case "repository-error":
      return "Retrait batterie impossible.";
    case "invalid-database-data":
      return "Données de retrait batterie incohérentes.";
  }
}
