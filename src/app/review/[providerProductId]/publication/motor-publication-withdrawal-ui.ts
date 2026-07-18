import {
  MOTOR_PUBLICATION_WITHDRAWAL_REASONS,
  type MotorPublicationWithdrawalReasonCode,
} from "../../../../server/motor-publication-withdrawal/motor-publication-withdrawal-types";
import {
  isMotorPublicationWithdrawalReasonCode,
} from "../../../../server/motor-publication-withdrawal/motor-publication-withdrawal-reasons";
import {
  normalizeProviderProductPublicationNote,
} from "../../../../server/provider-product-publication/provider-product-publication";

export type MotorPublicationWithdrawalActionState = {
  status: "idle" | "error" | "withdrawn";
  message: string | null;
  reasonCode?: MotorPublicationWithdrawalReasonCode | null;
  changed?: boolean;
  note?: string | null;
};

export class MotorPublicationWithdrawalFormError extends Error {
  readonly field: string | null;

  constructor(message: string, field: string | null = null) {
    super(message);
    this.name = "MotorPublicationWithdrawalFormError";
    this.field = field;
  }
}

export function canRenderMotorPublicationWithdrawal({
  publicationEnabled,
  withdrawalEnabled,
  publicationStatus,
  publicComponentId,
  publicComponentCategory,
}: {
  publicationEnabled: boolean;
  withdrawalEnabled: boolean;
  publicationStatus: "unpublished" | "published" | "withdrawn";
  publicComponentId: string | null;
  publicComponentCategory: string | null;
}) {
  return (
    publicationEnabled &&
    withdrawalEnabled &&
    publicationStatus === "published" &&
    publicComponentId !== null &&
    publicComponentCategory === "motor"
  );
}

function readSingleString(formData: Pick<FormData, "get">, field: string) {
  const value = formData.get(field);

  if (typeof value !== "string") {
    throw new MotorPublicationWithdrawalFormError(
      "Le formulaire de retrait est invalide.",
      field,
    );
  }

  return value;
}

export function parseMotorPublicationWithdrawalForm({
  providerProductId,
  formData,
}: {
  providerProductId: string;
  formData: Pick<FormData, "get">;
}) {
  const normalizedProviderProductId = providerProductId.trim();

  if (!normalizedProviderProductId) {
    throw new MotorPublicationWithdrawalFormError(
      "Le formulaire de retrait est invalide.",
      "providerProductId",
    );
  }

  const confirmation = formData.get("confirmWithdrawal");

  if (confirmation !== "on") {
    throw new MotorPublicationWithdrawalFormError(
      "Confirmez explicitement le retrait du catalogue.",
      "confirmWithdrawal",
    );
  }

  const reasonCode = readSingleString(formData, "reasonCode").trim();

  if (!isMotorPublicationWithdrawalReasonCode(reasonCode)) {
    throw new MotorPublicationWithdrawalFormError(
      "Le formulaire de retrait est invalide.",
      "reasonCode",
    );
  }

  const rawNote = formData.get("note");

  if (rawNote !== null && typeof rawNote !== "string") {
    throw new MotorPublicationWithdrawalFormError(
      "Le formulaire de retrait est invalide.",
      "note",
    );
  }

  let note: string | null;

  try {
    note = normalizeProviderProductPublicationNote(rawNote);
  } catch {
    throw new MotorPublicationWithdrawalFormError(
      "Le formulaire de retrait est invalide.",
      "note",
    );
  }

  return {
    providerProductId: normalizedProviderProductId,
    reasonCode,
    note,
  };
}

export function createIdleMotorPublicationWithdrawalActionState(): MotorPublicationWithdrawalActionState {
  return {
    status: "idle",
    message: null,
    reasonCode: null,
    changed: false,
    note: null,
  };
}

export { MOTOR_PUBLICATION_WITHDRAWAL_REASONS };
