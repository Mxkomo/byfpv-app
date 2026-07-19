import type {
  AvailableComponentPublicationCategory,
  AvailableComponentPublicationContracts,
} from "../component-publication-registry/component-publication-registry-types";

export type ComponentPublicationPublisher<
  K extends AvailableComponentPublicationCategory,
> = AvailableComponentPublicationContracts[K]["publish"];

export type ComponentPublicationArguments<
  K extends AvailableComponentPublicationCategory,
> = Parameters<ComponentPublicationPublisher<K>>[0];

export type ComponentPublicationResult<
  K extends AvailableComponentPublicationCategory,
> = Awaited<ReturnType<ComponentPublicationPublisher<K>>>;

export type RegisteredComponentPublicationRequest = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    category: K;
    publicationArguments: ComponentPublicationArguments<K>;
  }>;
}[AvailableComponentPublicationCategory];

export type RegisteredComponentPublicationRequestFor<
  K extends AvailableComponentPublicationCategory,
> = Extract<RegisteredComponentPublicationRequest, { category: K }>;

export type RegisteredComponentPublicationResultFor<
  TRequest extends RegisteredComponentPublicationRequest,
> = TRequest extends {
  category: infer K extends AvailableComponentPublicationCategory;
}
  ? ComponentPublicationResult<K>
  : never;

export type RegisteredComponentPublicationResult =
  RegisteredComponentPublicationResultFor<RegisteredComponentPublicationRequest>;
