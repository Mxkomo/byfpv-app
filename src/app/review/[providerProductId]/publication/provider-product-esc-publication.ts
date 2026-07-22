import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "@/server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";

export type InitialEscPublicationEvaluation = Readonly<{
  parsedForm: ParsedProviderProductComponentPublicationFormFor<"esc">;
  evaluation: ProviderProductComponentPublicationEvaluationResultFor<"esc">;
}>;

export function createInitialEscPublicationParsedForm(
  providerProductId: string,
): ParsedProviderProductComponentPublicationFormFor<"esc"> {
  return {
    category: "esc",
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

export async function loadInitialEscPublicationEvaluation({
  providerProductId,
  evaluationService,
}: Readonly<{
  providerProductId: string;
  evaluationService: ProviderProductComponentPublicationEvaluationService;
}>): Promise<InitialEscPublicationEvaluation> {
  const parsedForm = createInitialEscPublicationParsedForm(providerProductId);
  const evaluation = await evaluationService.evaluate({
    category: "esc",
    parsedForm,
  });

  return { parsedForm, evaluation };
}
