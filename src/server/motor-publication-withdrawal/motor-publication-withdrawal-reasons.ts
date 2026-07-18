import {
  MOTOR_PUBLICATION_WITHDRAWAL_REASONS,
  type MotorPublicationWithdrawalReasonCode,
} from "./motor-publication-withdrawal-types";

export const MOTOR_PUBLICATION_WITHDRAWAL_REASON_LABELS = {
  "incorrect-data": "Données incorrectes",
  duplicate: "Composant en doublon",
  discontinued: "Produit ou référence abandonné",
  "test-data": "Donnée de test ou de démonstration",
  other: "Autre raison interne",
} as const satisfies Record<MotorPublicationWithdrawalReasonCode, string>;

export function isMotorPublicationWithdrawalReasonCode(
  value: string,
): value is MotorPublicationWithdrawalReasonCode {
  return MOTOR_PUBLICATION_WITHDRAWAL_REASONS.includes(
    value as MotorPublicationWithdrawalReasonCode,
  );
}
