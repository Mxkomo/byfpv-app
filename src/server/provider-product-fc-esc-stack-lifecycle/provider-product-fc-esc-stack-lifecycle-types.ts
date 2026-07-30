import type {
  publishFcEscStackProviderProduct,
  PublishFcEscStackProviderProductInput,
  PublishFcEscStackProviderProductResult,
} from "../fc-esc-stack-publication/fc-esc-stack-publication";
import type { FcEscStackPublicationRepository } from "../fc-esc-stack-publication/fc-esc-stack-publication-repository-types";
import type {
  FcEscStackPublicationWithdrawalClock,
  FcEscStackPublicationWithdrawalRepository,
  WithdrawPublishedFcEscStackInput,
  WithdrawPublishedFcEscStackResult,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-types";

type FcEscStackPublicationServiceArguments = Parameters<
  typeof publishFcEscStackProviderProduct
>[0];

export type FcEscStackPublicationClock = NonNullable<
  FcEscStackPublicationServiceArguments["clock"]
>;

export type FcEscStackPublicationExecutionArguments = Readonly<{
  input: PublishFcEscStackProviderProductInput;
  clock?: FcEscStackPublicationClock;
}>;

export type FcEscStackWithdrawalExecutionArguments = Readonly<{
  input: WithdrawPublishedFcEscStackInput;
  clock?: FcEscStackPublicationWithdrawalClock;
}>;

export type ProviderProductFcEscStackLifecycleDependencies = Readonly<{
  publicationRepository: FcEscStackPublicationRepository;
  withdrawalRepository: FcEscStackPublicationWithdrawalRepository;
}>;

export type ProviderProductFcEscStackLifecycleService = Readonly<{
  executePublication(
    executionArguments: FcEscStackPublicationExecutionArguments,
  ): Promise<PublishFcEscStackProviderProductResult>;
  executeWithdrawal(
    executionArguments: FcEscStackWithdrawalExecutionArguments,
  ): Promise<WithdrawPublishedFcEscStackResult>;
}>;
