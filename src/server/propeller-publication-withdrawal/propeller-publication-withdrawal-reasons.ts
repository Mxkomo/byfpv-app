import {
  PROPELLER_PUBLICATION_WITHDRAWAL_REASONS,
  type PropellerPublicationWithdrawalReasonCode,
} from "./propeller-publication-withdrawal-types";

export const PROPELLER_PUBLICATION_WITHDRAWAL_REASON_LABELS = {
  "incorrect-data": "Données incorrectes",
  duplicate: "Composant en doublon",
  discontinued: "Produit ou référence abandonné",
  "test-data": "Donnée de test ou de démonstration",
  other: "Autre raison interne",
} as const satisfies Record<PropellerPublicationWithdrawalReasonCode, string>;

export function isPropellerPublicationWithdrawalReasonCode(
  value: string,
): value is PropellerPublicationWithdrawalReasonCode {
  return PROPELLER_PUBLICATION_WITHDRAWAL_REASONS.includes(
    value as PropellerPublicationWithdrawalReasonCode,
  );
}
