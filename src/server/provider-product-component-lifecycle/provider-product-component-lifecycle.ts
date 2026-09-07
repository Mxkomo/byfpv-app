import {
  publishRegisteredProviderProduct,
} from "../component-publication-dispatch";
import {
  withdrawRegisteredProviderProductPublication,
} from "../component-publication-withdrawal-dispatch";
import type {
  ProviderProductComponentLifecycleDependencies,
  ProviderProductComponentLifecycleService,
  ProviderProductComponentPublicationRequest,
  ProviderProductComponentPublicationResultFor,
  ProviderProductComponentWithdrawalRequest,
  ProviderProductComponentWithdrawalResultFor,
} from "./provider-product-component-lifecycle-types";

type AnyPublicationResult =
  ProviderProductComponentPublicationResultFor<
    ProviderProductComponentPublicationRequest
  >;

type AnyWithdrawalResult =
  ProviderProductComponentWithdrawalResultFor<
    ProviderProductComponentWithdrawalRequest
  >;

export function createProviderProductComponentLifecycleService(
  dependencies: ProviderProductComponentLifecycleDependencies,
): ProviderProductComponentLifecycleService {
  function executePublication<
    const TRequest extends ProviderProductComponentPublicationRequest,
  >(
    request: TRequest,
  ): Promise<ProviderProductComponentPublicationResultFor<TRequest>>;
  function executePublication(
    request: ProviderProductComponentPublicationRequest,
  ): Promise<AnyPublicationResult> {
    switch (request.category) {
      case "battery":
        return publishRegisteredProviderProduct({
          category: "battery",
          publicationArguments: {
            ...request.executionArguments,
            repository: dependencies.publicationRepositories.battery,
          },
        });
      case "fpv-camera":
        return publishRegisteredProviderProduct({
          category: "fpv-camera",
          publicationArguments: {
            ...request.executionArguments,
            repository: dependencies.publicationRepositories["fpv-camera"],
          },
        });
      case "video-transmitter":
        return publishRegisteredProviderProduct({
          category: "video-transmitter",
          publicationArguments: {
            ...request.executionArguments,
            repository:
              dependencies.publicationRepositories["video-transmitter"],
          },
        });
      case "video-antenna":
        return publishRegisteredProviderProduct({
          category: "video-antenna",
          publicationArguments: {
            ...request.executionArguments,
            repository:
              dependencies.publicationRepositories["video-antenna"],
          },
        });
      case "digital-vtx-system":
        return publishRegisteredProviderProduct({
          category: "digital-vtx-system",
          publicationArguments: {
            ...request.executionArguments,
            repository:
              dependencies.publicationRepositories["digital-vtx-system"],
          },
        });
      case "radio-receiver":
        return publishRegisteredProviderProduct({
          category: "radio-receiver",
          publicationArguments: {
            ...request.executionArguments,
            repository:
              dependencies.publicationRepositories["radio-receiver"],
          },
        });
      case "gps-module":
        return publishRegisteredProviderProduct({
          category: "gps-module",
          publicationArguments: {
            ...request.executionArguments,
            repository: dependencies.publicationRepositories["gps-module"],
          },
        });
      case "buzzer":
        return publishRegisteredProviderProduct({
          category: "buzzer",
          publicationArguments: {
            ...request.executionArguments,
            repository: dependencies.publicationRepositories.buzzer,
          },
        });
      case "esc":
        return publishRegisteredProviderProduct({
          category: "esc",
          publicationArguments: {
            ...request.executionArguments,
            repository: dependencies.publicationRepositories.esc,
          },
        });
      case "flight-controller":
        return publishRegisteredProviderProduct({
          category: "flight-controller",
          publicationArguments: {
            ...request.executionArguments,
            repository:
              dependencies.publicationRepositories["flight-controller"],
          },
        });
      case "frame":
        return publishRegisteredProviderProduct({
          category: "frame",
          publicationArguments: {
            ...request.executionArguments,
            repository: dependencies.publicationRepositories.frame,
          },
        });
      case "motor":
        return publishRegisteredProviderProduct({
          category: "motor",
          publicationArguments: {
            ...request.executionArguments,
            repository: dependencies.publicationRepositories.motor,
          },
        });
      case "propeller":
        return publishRegisteredProviderProduct({
          category: "propeller",
          publicationArguments: {
            ...request.executionArguments,
            repository: dependencies.publicationRepositories.propeller,
          },
        });
      default:
        return assertNever(request);
    }
  }

  function executeWithdrawal<
    const TRequest extends ProviderProductComponentWithdrawalRequest,
  >(
    request: TRequest,
  ): Promise<ProviderProductComponentWithdrawalResultFor<TRequest>>;
  function executeWithdrawal(
    request: ProviderProductComponentWithdrawalRequest,
  ): Promise<AnyWithdrawalResult> {
    switch (request.category) {
      case "battery":
        return withdrawRegisteredProviderProductPublication({
          category: "battery",
          withdrawalArguments: {
            ...request.executionArguments,
            repository: dependencies.withdrawalRepositories.battery,
          },
        });
      case "esc":
        return withdrawRegisteredProviderProductPublication({
          category: "esc",
          withdrawalArguments: {
            ...request.executionArguments,
            repository: dependencies.withdrawalRepositories.esc,
          },
        });
      case "flight-controller":
        return withdrawRegisteredProviderProductPublication({
          category: "flight-controller",
          withdrawalArguments: {
            ...request.executionArguments,
            repository:
              dependencies.withdrawalRepositories["flight-controller"],
          },
        });
      case "frame":
        return withdrawRegisteredProviderProductPublication({
          category: "frame",
          withdrawalArguments: {
            ...request.executionArguments,
            repository: dependencies.withdrawalRepositories.frame,
          },
        });
      case "motor":
        return withdrawRegisteredProviderProductPublication({
          category: "motor",
          withdrawalArguments: {
            ...request.executionArguments,
            repository: dependencies.withdrawalRepositories.motor,
          },
        });
      case "propeller":
        return withdrawRegisteredProviderProductPublication({
          category: "propeller",
          withdrawalArguments: {
            ...request.executionArguments,
            repository: dependencies.withdrawalRepositories.propeller,
          },
        });
      default:
        return assertNever(request);
    }
  }

  return Object.freeze({
    executePublication,
    executeWithdrawal,
  });
}

function assertNever(value: never): never {
  void value;
  throw new Error("Unsupported registered component lifecycle category.");
}
