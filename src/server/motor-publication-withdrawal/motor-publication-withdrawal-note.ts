import {
  createComponentPublicationWithdrawalEventNote,
  parseComponentPublicationWithdrawalEventReason,
} from "../component-publication-withdrawal";
import {
  MotorPublicationWithdrawalError,
  toMotorPublicationWithdrawalError,
} from "./motor-publication-withdrawal-errors";
import type {
  MotorPublicationWithdrawalReasonCode,
} from "./motor-publication-withdrawal-types";

export function createMotorPublicationWithdrawalEventNote({
  reasonCode,
  note,
}: {
  reasonCode: MotorPublicationWithdrawalReasonCode;
  note: string | null | undefined;
}) {
  try {
    return createComponentPublicationWithdrawalEventNote({ reasonCode, note });
  } catch (error) {
    const motorError = toMotorPublicationWithdrawalError(error);

    throw new MotorPublicationWithdrawalError(
      motorError.code,
      "Note de retrait moteur invalide.",
    );
  }
}

export function parseMotorPublicationWithdrawalEventReason(
  note: string | null,
) {
  try {
    return parseComponentPublicationWithdrawalEventReason(note);
  } catch (error) {
    const motorError = toMotorPublicationWithdrawalError(error);

    throw new MotorPublicationWithdrawalError(
      motorError.code,
      "Note de retrait moteur invalide.",
    );
  }
}
