import { ComponentPublicationDomainError } from "../component-publication/component-publication-errors";

export type ComponentPublicationRegistryErrorCode =
  | "invalid-category"
  | "publication-unavailable";

export class ComponentPublicationRegistryError extends ComponentPublicationDomainError {
  readonly code: ComponentPublicationRegistryErrorCode;

  constructor(code: ComponentPublicationRegistryErrorCode, message: string) {
    super(message);
    this.name = "ComponentPublicationRegistryError";
    this.code = code;
  }
}
