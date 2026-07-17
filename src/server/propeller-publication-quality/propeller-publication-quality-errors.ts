export type PropellerPublicationQualityErrorCode =
  | "invalid-quality-acknowledgement";

export class PropellerPublicationQualityError extends Error {
  readonly code: PropellerPublicationQualityErrorCode;

  constructor(code: PropellerPublicationQualityErrorCode, message: string) {
    super(message);
    this.name = "PropellerPublicationQualityError";
    this.code = code;
  }
}
