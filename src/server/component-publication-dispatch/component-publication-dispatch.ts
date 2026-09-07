import {
  requireAvailableComponentPublicationCategoryDefinition,
  type AvailableComponentPublicationCategoryDefinition,
  type AnyAvailableComponentPublicationCategoryDefinition,
  type AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import type {
  RegisteredComponentPublicationRequest,
  RegisteredComponentPublicationResult,
  RegisteredComponentPublicationResultFor,
} from "./component-publication-dispatch-types";

export function resolveRegisteredComponentPublisher<
  K extends AvailableComponentPublicationCategory,
>(
  value: K,
): AvailableComponentPublicationCategoryDefinition<K>;
export function resolveRegisteredComponentPublisher(
  value: unknown,
): AnyAvailableComponentPublicationCategoryDefinition;
export function resolveRegisteredComponentPublisher(
  value: unknown,
): AnyAvailableComponentPublicationCategoryDefinition {
  return requireAvailableComponentPublicationCategoryDefinition(value);
}

export function publishRegisteredProviderProduct<
  const TRequest extends RegisteredComponentPublicationRequest,
>(
  request: TRequest,
): Promise<RegisteredComponentPublicationResultFor<TRequest>>;
export function publishRegisteredProviderProduct(
  request: RegisteredComponentPublicationRequest,
): Promise<RegisteredComponentPublicationResult> {
  switch (request.category) {
    case "battery":
      return resolveRegisteredComponentPublisher("battery").publish(
        request.publicationArguments,
      );
    case "fpv-camera":
      return resolveRegisteredComponentPublisher("fpv-camera").publish(
        request.publicationArguments,
      );
    case "video-transmitter":
      return resolveRegisteredComponentPublisher("video-transmitter").publish(
        request.publicationArguments,
      );
    case "video-antenna":
      return resolveRegisteredComponentPublisher("video-antenna").publish(
        request.publicationArguments,
      );
    case "digital-vtx-system":
      return resolveRegisteredComponentPublisher("digital-vtx-system").publish(
        request.publicationArguments,
      );
    case "radio-receiver":
      return resolveRegisteredComponentPublisher("radio-receiver").publish(
        request.publicationArguments,
      );
    case "gps-module":
      return resolveRegisteredComponentPublisher("gps-module").publish(
        request.publicationArguments,
      );
    case "buzzer":
      return resolveRegisteredComponentPublisher("buzzer").publish(
        request.publicationArguments,
      );
    case "esc":
      return resolveRegisteredComponentPublisher("esc").publish(
        request.publicationArguments,
      );
    case "flight-controller":
      return resolveRegisteredComponentPublisher("flight-controller").publish(
        request.publicationArguments,
      );
    case "frame":
      return resolveRegisteredComponentPublisher("frame").publish(
        request.publicationArguments,
      );
    case "motor":
      return resolveRegisteredComponentPublisher("motor").publish(
        request.publicationArguments,
      );
    case "propeller":
      return resolveRegisteredComponentPublisher("propeller").publish(
        request.publicationArguments,
      );
    default:
      return assertNever(request);
  }
}

function assertNever(value: never): never {
  void value;
  throw new Error("Catégorie de publication enregistrée non prise en charge.");
}
