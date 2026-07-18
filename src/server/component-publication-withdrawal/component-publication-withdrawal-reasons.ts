import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS,
  type ComponentPublicationWithdrawalReasonCode,
} from "./component-publication-withdrawal-types";

export const COMPONENT_PUBLICATION_WITHDRAWAL_REASON_LABELS = {
  "incorrect-data": "Données incorrectes",
  duplicate: "Composant en doublon",
  discontinued: "Produit ou référence abandonné",
  "test-data": "Donnée de test ou de démonstration",
  other: "Autre raison interne",
} as const satisfies Record<ComponentPublicationWithdrawalReasonCode, string>;

export function isComponentPublicationWithdrawalReasonCode(
  value: string,
): value is ComponentPublicationWithdrawalReasonCode {
  return COMPONENT_PUBLICATION_WITHDRAWAL_REASONS.includes(
    value as ComponentPublicationWithdrawalReasonCode,
  );
}
