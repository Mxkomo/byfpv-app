export type PublicComponentMarketOffersErrorCode =
  | "invalid-input"
  | "invalid-market"
  | "public-component-not-found"
  | "invalid-database-data"
  | "repository-error";

export class PublicComponentMarketOffersError extends Error {
  readonly code: PublicComponentMarketOffersErrorCode;

  constructor(code: PublicComponentMarketOffersErrorCode, message: string) {
    super(message);
    this.name = "PublicComponentMarketOffersError";
    this.code = code;
  }
}

export function toSafePublicComponentMarketOffersRepositoryError(
  error: unknown,
  message: string,
) {
  if (error instanceof PublicComponentMarketOffersError) {
    return error;
  }

  return new PublicComponentMarketOffersError("repository-error", message);
}
