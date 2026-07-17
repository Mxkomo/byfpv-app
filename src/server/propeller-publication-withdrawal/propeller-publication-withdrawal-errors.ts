export type PropellerPublicationWithdrawalErrorCode =
  | "invalid-input"
  | "invalid-withdrawal-reason"
  | "withdrawal-confirmation-required"
  | "not-found"
  | "publication-not-found"
  | "publication-not-published"
  | "publication-component-link-missing"
  | "public-component-not-found"
  | "public-component-not-propeller"
  | "public-component-already-withdrawn-inconsistent"
  | "publication-withdrawal-state-inconsistent"
  | "repository-error";

export class PropellerPublicationWithdrawalError extends Error {
  readonly code: PropellerPublicationWithdrawalErrorCode;

  constructor(code: PropellerPublicationWithdrawalErrorCode, message: string) {
    super(message);
    this.name = "PropellerPublicationWithdrawalError";
    this.code = code;
  }
}

export function toSafePropellerPublicationWithdrawalRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof PropellerPublicationWithdrawalError) {
    return error;
  }

  return new PropellerPublicationWithdrawalError("repository-error", message);
}
