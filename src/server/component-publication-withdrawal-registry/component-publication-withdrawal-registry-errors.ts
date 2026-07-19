import { ComponentPublicationDomainError } from "../component-publication/component-publication-errors";

export type ComponentPublicationWithdrawalRegistryErrorCode =
  | "invalid-category"
  | "withdrawal-unavailable";

export class ComponentPublicationWithdrawalRegistryError extends ComponentPublicationDomainError {
  readonly code: ComponentPublicationWithdrawalRegistryErrorCode;

  constructor(
    code: ComponentPublicationWithdrawalRegistryErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ComponentPublicationWithdrawalRegistryError";
    this.code = code;
  }
}
