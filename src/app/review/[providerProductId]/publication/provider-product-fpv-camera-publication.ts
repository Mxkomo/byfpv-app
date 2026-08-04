import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "@/server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";

export type InitialFpvCameraPublicationEvaluation = Readonly<{
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"fpv-camera">;
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"fpv-camera">;
}>;

export function createInitialFpvCameraPublicationParsedForm(
  providerProductId: string,
): ParsedProviderProductComponentPublicationFormFor<"fpv-camera"> {
  return {
    category: "fpv-camera",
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

export async function loadInitialFpvCameraPublicationEvaluation({
  providerProductId,
  evaluationService,
}: Readonly<{
  providerProductId: string;
  evaluationService:
    ProviderProductComponentPublicationEvaluationService;
}>): Promise<InitialFpvCameraPublicationEvaluation> {
  const parsedForm =
    createInitialFpvCameraPublicationParsedForm(providerProductId);
  const evaluation = await evaluationService.evaluate({
    category: "fpv-camera",
    parsedForm,
  });

  return { parsedForm, evaluation };
}
