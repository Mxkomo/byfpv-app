import type {
  AvailableComponentPublicationWithdrawalCategory,
  AvailableComponentPublicationWithdrawalContracts,
} from "../component-publication-withdrawal-registry/component-publication-withdrawal-registry-types";

export type ComponentPublicationWithdrawalPublisher<
  K extends AvailableComponentPublicationWithdrawalCategory,
> = AvailableComponentPublicationWithdrawalContracts[K]["withdraw"];

export type ComponentPublicationWithdrawalArguments<
  K extends AvailableComponentPublicationWithdrawalCategory,
> = Parameters<ComponentPublicationWithdrawalPublisher<K>>[0];

export type ComponentPublicationWithdrawalResult<
  K extends AvailableComponentPublicationWithdrawalCategory,
> = Awaited<ReturnType<ComponentPublicationWithdrawalPublisher<K>>>;

type ServerControlledWithdrawalCategory = Readonly<{
  expectedCategory?: never;
}>;

export type RegisteredComponentPublicationWithdrawalRequest = {
  [K in AvailableComponentPublicationWithdrawalCategory]: Readonly<{
    category: K;
    withdrawalArguments: ComponentPublicationWithdrawalArguments<K> &
      ServerControlledWithdrawalCategory;
  }>;
}[AvailableComponentPublicationWithdrawalCategory];

export type RegisteredComponentPublicationWithdrawalRequestFor<
  K extends AvailableComponentPublicationWithdrawalCategory,
> = Extract<
  RegisteredComponentPublicationWithdrawalRequest,
  { category: K }
>;

export type RegisteredComponentPublicationWithdrawalResultFor<
  TRequest extends RegisteredComponentPublicationWithdrawalRequest,
> = TRequest extends {
  category: infer K extends AvailableComponentPublicationWithdrawalCategory;
}
  ? ComponentPublicationWithdrawalResult<K>
  : never;

export type RegisteredComponentPublicationWithdrawalResult =
  RegisteredComponentPublicationWithdrawalResultFor<RegisteredComponentPublicationWithdrawalRequest>;
