import {
  requireAvailableComponentPublicationWithdrawalDefinition,
  type AnyAvailableComponentPublicationWithdrawalDefinition,
  type AvailableComponentPublicationWithdrawalCategory,
  type AvailableComponentPublicationWithdrawalDefinition,
} from "../component-publication-withdrawal-registry";
import type {
  RegisteredComponentPublicationWithdrawalRequest,
  RegisteredComponentPublicationWithdrawalResult,
  RegisteredComponentPublicationWithdrawalResultFor,
} from "./component-publication-withdrawal-dispatch-types";

export function resolveRegisteredComponentWithdrawal<
  K extends AvailableComponentPublicationWithdrawalCategory,
>(
  value: K,
): AvailableComponentPublicationWithdrawalDefinition<K>;
export function resolveRegisteredComponentWithdrawal(
  value: unknown,
): AnyAvailableComponentPublicationWithdrawalDefinition;
export function resolveRegisteredComponentWithdrawal(
  value: unknown,
): AnyAvailableComponentPublicationWithdrawalDefinition {
  return requireAvailableComponentPublicationWithdrawalDefinition(value);
}

export function withdrawRegisteredProviderProductPublication<
  const TRequest extends RegisteredComponentPublicationWithdrawalRequest,
>(
  request: TRequest,
): Promise<RegisteredComponentPublicationWithdrawalResultFor<TRequest>>;
export function withdrawRegisteredProviderProductPublication(
  request: RegisteredComponentPublicationWithdrawalRequest,
): Promise<RegisteredComponentPublicationWithdrawalResult> {
  switch (request.category) {
    case "battery":
      return resolveRegisteredComponentWithdrawal("battery").withdraw(
        request.withdrawalArguments,
      );
    case "esc":
      return resolveRegisteredComponentWithdrawal("esc").withdraw(
        request.withdrawalArguments,
      );
    case "flight-controller":
      return resolveRegisteredComponentWithdrawal(
        "flight-controller",
      ).withdraw(request.withdrawalArguments);
    case "frame":
      return resolveRegisteredComponentWithdrawal("frame").withdraw(
        request.withdrawalArguments,
      );
    case "motor":
      return resolveRegisteredComponentWithdrawal("motor").withdraw(
        request.withdrawalArguments,
      );
    case "propeller":
      return resolveRegisteredComponentWithdrawal("propeller").withdraw(
        request.withdrawalArguments,
      );
    default:
      return assertNever(request);
  }
}

function assertNever(value: never): never {
  void value;
  throw new Error("Catégorie de retrait enregistrée non prise en charge.");
}
