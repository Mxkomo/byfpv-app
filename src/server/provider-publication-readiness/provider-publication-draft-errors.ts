export type ProviderPublicationDraftErrorCode =
  | "invalid-input"
  | "unsupported-category"
  | "unsupported-version";

export class ProviderPublicationDraftError extends Error {
  readonly code: ProviderPublicationDraftErrorCode;

  constructor(code: ProviderPublicationDraftErrorCode, message: string) {
    super(message);
    this.name = "ProviderPublicationDraftError";
    this.code = code;
  }
}
