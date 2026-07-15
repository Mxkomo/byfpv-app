export type AliExpressMarketOfferIngestionErrorCode =
  | "invalid-input"
  | "configuration"
  | "repository-error";

export class AliExpressMarketOfferIngestionError extends Error {
  readonly code: AliExpressMarketOfferIngestionErrorCode;

  constructor(code: AliExpressMarketOfferIngestionErrorCode, message: string) {
    super(message);
    this.name = "AliExpressMarketOfferIngestionError";
    this.code = code;
  }
}

export function toSafeAliExpressMarketOfferIngestionRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof AliExpressMarketOfferIngestionError) {
    return error;
  }

  return new AliExpressMarketOfferIngestionError("repository-error", message);
}
