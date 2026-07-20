import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "@/server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";

export type InitialFramePublicationEvaluation = Readonly<{
  parsedForm: ParsedProviderProductComponentPublicationFormFor<"frame">;
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"frame">;
}>;

export function createInitialFramePublicationParsedForm(
  providerProductId: string,
): ParsedProviderProductComponentPublicationFormFor<"frame"> {
  return {
    category: "frame",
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

export async function loadInitialFramePublicationEvaluation({
  providerProductId,
  evaluationService,
}: Readonly<{
  providerProductId: string;
  evaluationService:
    ProviderProductComponentPublicationEvaluationService;
}>): Promise<InitialFramePublicationEvaluation> {
  const parsedForm =
    createInitialFramePublicationParsedForm(providerProductId);
  const evaluation = await evaluationService.evaluate({
    category: "frame",
    parsedForm,
  });

  return { parsedForm, evaluation };
}
