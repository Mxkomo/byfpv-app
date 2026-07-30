export const FC_ESC_STACK_PUBLICATION_WITHDRAWAL_ERROR_CODES = [
  "invalid-input",
  "provider-product-not-found",
  "publication-not-found",
  "publication-target-conflict",
  "publication-not-published",
  "public-bundle-not-found",
  "unsupported-bundle-type",
  "invalid-publication-state",
  "invalid-bundle-state",
  "publication-foundation-failed",
  "invalid-database-data",
  "repository-error",
] as const;

export type FcEscStackPublicationWithdrawalErrorCode =
  (typeof FC_ESC_STACK_PUBLICATION_WITHDRAWAL_ERROR_CODES)[number];

export class FcEscStackPublicationWithdrawalError extends Error {
  readonly code: FcEscStackPublicationWithdrawalErrorCode;

  constructor(
    code: FcEscStackPublicationWithdrawalErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "FcEscStackPublicationWithdrawalError";
    this.code = code;
  }
}

export function toSafeFcEscStackPublicationWithdrawalError(error: unknown) {
  if (error instanceof FcEscStackPublicationWithdrawalError) {
    return error;
  }

  return new FcEscStackPublicationWithdrawalError(
    "repository-error",
    "Retrait de la stack FC/ESC impossible.",
  );
}
