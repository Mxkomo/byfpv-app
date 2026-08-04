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
  remoteMessage?: string;
  httpStatus?: number;
  message: string;
  requestId?: string;
};

export class AliExpressError extends Error {
  readonly category: AliExpressErrorCategory;
  readonly operation: string | undefined;
  readonly remoteCode: string | undefined;
  readonly remoteMessage: string | undefined;
  readonly httpStatus: number | undefined;
  readonly requestId: string | undefined;

  constructor(details: AliExpressSafeErrorDetails) {
    super(details.message);
    this.name = "AliExpressError";
    this.category = details.category;
    this.operation = details.operation;
    this.remoteCode = details.remoteCode;
    this.remoteMessage = details.remoteMessage;
    this.httpStatus = details.httpStatus;
    this.requestId = details.requestId;
  }

  toSafeDetails(): AliExpressSafeErrorDetails {
    return {
      category: this.category,
      operation: this.operation,
      remoteCode: this.remoteCode,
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
