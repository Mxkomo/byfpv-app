import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "@/server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";

export type InitialFlightControllerPublicationEvaluation = Readonly<{
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"flight-controller">;
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;
}>;

export function createInitialFlightControllerPublicationParsedForm(
  providerProductId: string,
): ParsedProviderProductComponentPublicationFormFor<"flight-controller"> {
  return {
    category: "flight-controller",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId,
        overrides: {},
        acknowledgedQualityWarnings: [],
      },
    },
  };
}

export async function loadInitialFlightControllerPublicationEvaluation({
  providerProductId,
  evaluationService,
}: Readonly<{
  providerProductId: string;
  evaluationService: ProviderProductComponentPublicationEvaluationService;
}>): Promise<InitialFlightControllerPublicationEvaluation> {
  const parsedForm =
    createInitialFlightControllerPublicationParsedForm(providerProductId);
  const evaluation = await evaluationService.evaluate({
    category: "flight-controller",
    parsedForm,
  });

  return { parsedForm, evaluation };
}
