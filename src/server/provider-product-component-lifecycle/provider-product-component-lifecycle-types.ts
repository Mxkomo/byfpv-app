import type {
  ComponentPublicationArguments,
  ComponentPublicationResult,
  RegisteredComponentPublicationRequest,
} from "../component-publication-dispatch";
import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import type {
  ComponentPublicationWithdrawalArguments,
  ComponentPublicationWithdrawalResult,
  RegisteredComponentPublicationWithdrawalRequest,
} from "../component-publication-withdrawal-dispatch";
import type {
  AvailableComponentPublicationWithdrawalCategory,
} from "../component-publication-withdrawal-registry";

type RegisteredPublicationCategory =
  RegisteredComponentPublicationRequest["category"];

type RegisteredWithdrawalCategory =
  RegisteredComponentPublicationWithdrawalRequest["category"];

export type ComponentPublicationRepositoryFor<
  K extends RegisteredPublicationCategory,
> = ComponentPublicationArguments<K> extends {
  repository: infer TRepository;
}
  ? TRepository
  : never;

export type ComponentPublicationWithdrawalRepositoryFor<
  K extends RegisteredWithdrawalCategory,
> = ComponentPublicationWithdrawalArguments<K> extends {
  repository: infer TRepository;
}
  ? TRepository
  : never;

export type ComponentPublicationExecutionArguments<
  K extends AvailableComponentPublicationCategory,
> = Omit<ComponentPublicationArguments<K>, "repository">;

export type ComponentPublicationWithdrawalExecutionArguments<
  K extends AvailableComponentPublicationWithdrawalCategory,
> = Omit<ComponentPublicationWithdrawalArguments<K>, "repository">;

export type ProviderProductComponentLifecycleDependencies = Readonly<{
  publicationRepositories: Readonly<{
    [K in AvailableComponentPublicationCategory]:
      ComponentPublicationRepositoryFor<K>;
  }>;
  withdrawalRepositories: Readonly<{
    [K in AvailableComponentPublicationWithdrawalCategory]:
      ComponentPublicationWithdrawalRepositoryFor<K>;
  }>;
}>;

export type ProviderProductComponentPublicationRequest = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    category: K;
    executionArguments: ComponentPublicationExecutionArguments<K>;
  }>;
}[AvailableComponentPublicationCategory];

export type ProviderProductComponentPublicationRequestFor<
  K extends AvailableComponentPublicationCategory,
> = Extract<ProviderProductComponentPublicationRequest, { category: K }>;

export type ProviderProductComponentPublicationResultFor<
  TRequest extends ProviderProductComponentPublicationRequest,
> = TRequest extends {
  category: infer K extends AvailableComponentPublicationCategory;
}
  ? ComponentPublicationResult<K>
  : never;

export type ProviderProductComponentWithdrawalRequest = {
  [K in AvailableComponentPublicationWithdrawalCategory]: Readonly<{
    category: K;
    executionArguments:
      ComponentPublicationWithdrawalExecutionArguments<K>;
  }>;
}[AvailableComponentPublicationWithdrawalCategory];

export type ProviderProductComponentWithdrawalRequestFor<
  K extends AvailableComponentPublicationWithdrawalCategory,
> = Extract<ProviderProductComponentWithdrawalRequest, { category: K }>;

export type ProviderProductComponentWithdrawalResultFor<
  TRequest extends ProviderProductComponentWithdrawalRequest,
> = TRequest extends {
  category: infer K extends AvailableComponentPublicationWithdrawalCategory;
}
  ? ComponentPublicationWithdrawalResult<K>
  : never;

export type ProviderProductComponentLifecycleService = Readonly<{
  executePublication: <
    const TRequest extends ProviderProductComponentPublicationRequest,
  >(
    request: TRequest,
  ) => Promise<ProviderProductComponentPublicationResultFor<TRequest>>;
  executeWithdrawal: <
    const TRequest extends ProviderProductComponentWithdrawalRequest,
  >(
    request: TRequest,
  ) => Promise<ProviderProductComponentWithdrawalResultFor<TRequest>>;
}>;
