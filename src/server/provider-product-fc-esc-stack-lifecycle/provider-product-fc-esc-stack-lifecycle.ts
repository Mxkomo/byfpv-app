import {
  publishFcEscStackProviderProduct,
} from "../fc-esc-stack-publication/fc-esc-stack-publication";
import {
  withdrawPublishedFcEscStack,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal";
import type {
  ProviderProductFcEscStackLifecycleDependencies,
  ProviderProductFcEscStackLifecycleService,
} from "./provider-product-fc-esc-stack-lifecycle-types";

export function createProviderProductFcEscStackLifecycleService(
  dependencies: ProviderProductFcEscStackLifecycleDependencies,
): ProviderProductFcEscStackLifecycleService {
  return Object.freeze({
    executePublication(executionArguments) {
      return publishFcEscStackProviderProduct({
        repository: dependencies.publicationRepository,
        ...executionArguments,
      });
    },

    executeWithdrawal(executionArguments) {
      return withdrawPublishedFcEscStack({
        repository: dependencies.withdrawalRepository,
        ...executionArguments,
      });
    },
  });
}
