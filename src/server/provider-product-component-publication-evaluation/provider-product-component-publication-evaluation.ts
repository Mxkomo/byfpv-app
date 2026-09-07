import type {
  ProviderProductComponentPublicationEvaluationDependencies,
  ProviderProductComponentPublicationEvaluationRequest,
  ProviderProductComponentPublicationEvaluationResult,
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "./provider-product-component-publication-evaluation-types";

export function createProviderProductComponentPublicationEvaluationService(
  dependencies: ProviderProductComponentPublicationEvaluationDependencies,
): ProviderProductComponentPublicationEvaluationService {
  function evaluate<
    const TRequest extends
      ProviderProductComponentPublicationEvaluationRequest,
  >(
    request: TRequest,
  ): Promise<
    ProviderProductComponentPublicationEvaluationResultFor<
      TRequest["category"]
    >
  >;
  function evaluate(
    request: ProviderProductComponentPublicationEvaluationRequest,
  ): Promise<ProviderProductComponentPublicationEvaluationResult> {
    switch (request.category) {
      case "battery":
        return dependencies.evaluators.battery(request);
      case "fpv-camera":
        return dependencies.evaluators["fpv-camera"](request);
      case "video-transmitter":
        return dependencies.evaluators["video-transmitter"](request);
      case "video-antenna":
        return dependencies.evaluators["video-antenna"](request);
      case "digital-vtx-system":
        return dependencies.evaluators["digital-vtx-system"](request);
      case "radio-receiver":
        return dependencies.evaluators["radio-receiver"](request);
      case "gps-module":
        return dependencies.evaluators["gps-module"](request);
      case "buzzer":
        return dependencies.evaluators.buzzer(request);
      case "esc":
        return dependencies.evaluators.esc(request);
      case "flight-controller":
        return dependencies.evaluators["flight-controller"](request);
      case "frame":
        return dependencies.evaluators.frame(request);
      case "motor":
        return dependencies.evaluators.motor(request);
      case "propeller":
        return dependencies.evaluators.propeller(request);
      default:
        return assertNever(request);
    }
  }

  return Object.freeze({ evaluate });
}

function assertNever(value: never): never {
  void value;
  throw new Error("Unsupported component publication evaluation category.");
}
