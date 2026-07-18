import {
  assertComponentWithdrawalUpdatedComponentRow,
  toComponentWithdrawalComponentFromPostgresRow,
  toComponentWithdrawalPublicationFromPostgresRow,
  type ComponentPublicationWithdrawalComponentRow,
  type ComponentPublicationWithdrawalPublicationRow,
} from "../component-publication-withdrawal";
import {
  MotorPublicationWithdrawalError,
  toMotorPublicationWithdrawalError,
} from "./motor-publication-withdrawal-errors";

export type MotorPublicationWithdrawalPublicationRow =
  ComponentPublicationWithdrawalPublicationRow;

export type MotorPublicationWithdrawalComponentRow =
  ComponentPublicationWithdrawalComponentRow;

export function toMotorWithdrawalPublicationFromPostgresRow(
  row: MotorPublicationWithdrawalPublicationRow,
) {
  try {
    return toComponentWithdrawalPublicationFromPostgresRow(row);
  } catch (error) {
    const motorError = toMotorPublicationWithdrawalError(error);

    throw new MotorPublicationWithdrawalError(
      motorError.code,
      "Données PostgreSQL de publication moteur incohérentes.",
    );
  }
}

export function toMotorWithdrawalComponentFromPostgresRow(
  row: MotorPublicationWithdrawalComponentRow,
) {
  try {
    return toComponentWithdrawalComponentFromPostgresRow(row);
  } catch (error) {
    const motorError = toMotorPublicationWithdrawalError(error);

    throw new MotorPublicationWithdrawalError(
      motorError.code,
      row.catalog_status === "withdrawn" && row.withdrawn_at === null
        ? "État PostgreSQL du composant moteur incohérent."
        : "Données PostgreSQL du composant moteur incohérentes.",
    );
  }
}

export function assertMotorWithdrawalUpdatedComponentRow(
  row: MotorPublicationWithdrawalComponentRow | undefined,
) {
  try {
    return assertComponentWithdrawalUpdatedComponentRow(row);
  } catch (error) {
    const motorError = toMotorPublicationWithdrawalError(error);

    throw new MotorPublicationWithdrawalError(
      motorError.code,
      "Retrait concurrent du composant public.",
    );
  }
}
