export type AliExpressErrorCategory =
  | "configuration"
  | "timeout"
  | "network"
  | "http"
  | "remote-api"
  | "invalid-response";

export type AliExpressSafeErrorDetails = {
  category: AliExpressErrorCategory;
  operation?: string;
  remoteCode?: string;
  /** error_response.sub_code ("405": no such product or SKU). */
  remoteSubCode?: string;
  remoteMessage?: string;
  httpStatus?: number;
  message: string;
  requestId?: string;
};

export class AliExpressError extends Error {
  readonly category: AliExpressErrorCategory;
  readonly operation: string | undefined;
  readonly remoteCode: string | undefined;
  readonly remoteSubCode: string | undefined;
  readonly remoteMessage: string | undefined;
  readonly httpStatus: number | undefined;
  readonly requestId: string | undefined;

  constructor(details: AliExpressSafeErrorDetails) {
    super(details.message);
    this.name = "AliExpressError";
    this.category = details.category;
    this.operation = details.operation;
    this.remoteCode = details.remoteCode;
    this.remoteSubCode = details.remoteSubCode;
    this.remoteMessage = details.remoteMessage;
    this.httpStatus = details.httpStatus;
    this.requestId = details.requestId;
  }

  toSafeDetails(): AliExpressSafeErrorDetails {
    return {
      category: this.category,
      operation: this.operation,
      remoteCode: this.remoteCode,
      remoteSubCode: this.remoteSubCode,
      remoteMessage: this.remoteMessage,
      httpStatus: this.httpStatus,
      message: this.message,
      requestId: this.requestId,
    };
  }
}

export function createAliExpressError(
  details: AliExpressSafeErrorDetails,
): AliExpressError {
  return new AliExpressError(details);
}

// Réponse "détail produit" valide mais sans aucun produit : l'annonce a
// été retirée (ou n'est plus éligible à l'affiliation). À distinguer des
// erreurs transitoires (réseau, "Erreur API AliExpress distante"), qui ne
// disent rien de l'annonce elle-même.
export const ALIEXPRESS_MISSING_PRODUCT_MESSAGE =
  "Réponse AliExpress détail sans produit.";

export function isAliExpressMissingProductError(error: unknown): boolean {
  return (
    error instanceof AliExpressError &&
    error.category === "invalid-response" &&
    error.message === ALIEXPRESS_MISSING_PRODUCT_MESSAGE
  );
}

// "Api access frequency exceeds the limit": a throttle, never a sign that the
// listing is gone. Callers pause and retry.
export function isAliExpressCallLimitError(error: unknown): boolean {
  return error instanceof AliExpressError && error.category === "remote-api" && error.remoteCode === "ApiCallLimit";
}

// SKU API "15 / 405": no such listing, or none of the requested sku_ids is
// sold — the same answer for a removed listing and for a removed variant
// asked alone (ask a variant still sold alongside to tell them apart).
export function isAliExpressMissingSkuError(error: unknown): boolean {
  return error instanceof AliExpressError && error.category === "remote-api" && error.remoteCode === "15" && error.remoteSubCode === "405";
}
