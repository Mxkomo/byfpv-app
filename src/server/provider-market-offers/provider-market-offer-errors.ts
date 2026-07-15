export type ProviderMarketOfferErrorCode =
  | "invalid-input"
  | "not-found"
  | "repository-error";

export class ProviderMarketOfferError extends Error {
  readonly code: ProviderMarketOfferErrorCode;

  constructor(code: ProviderMarketOfferErrorCode, message: string) {
    super(message);
    this.name = "ProviderMarketOfferError";
    this.code = code;
  }
}

export function toSafeProviderMarketOfferRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof ProviderMarketOfferError) {
    return error;
  }

  return new ProviderMarketOfferError("repository-error", message);
}
