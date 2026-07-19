import { ComponentPublicationDomainError } from "../component-publication/component-publication-errors";

export type ProviderProductComponentPublicationFormErrorCode =
  | "invalid-category"
  | "invalid-provider-product-id"
  | "invalid-form-data"
  | "invalid-intent"
  | "invalid-acknowledgement";

export type ProviderProductComponentPublicationFormIssue = Readonly<{
  field: string;
  code: string;
  message: string;
}>;

export class ProviderProductComponentPublicationFormError extends ComponentPublicationDomainError {
  readonly code: ProviderProductComponentPublicationFormErrorCode;
  readonly issues: readonly ProviderProductComponentPublicationFormIssue[];

  constructor(
    code: ProviderProductComponentPublicationFormErrorCode,
    message: string,
    issues: readonly ProviderProductComponentPublicationFormIssue[] = [],
  ) {
    super(message);
    this.name = "ProviderProductComponentPublicationFormError";
    this.code = code;
    this.issues = Object.freeze([...issues]);
  }
}

