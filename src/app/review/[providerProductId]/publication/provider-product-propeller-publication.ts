import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../../../../server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "../../../../server/provider-product-component-publication-evaluation";

export type InitialPropellerPublicationEvaluation = Readonly<{
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"propeller">;
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"propeller">;
}>;

export function createInitialPropellerPublicationParsedForm(
  providerProductId: string,
): ParsedProviderProductComponentPublicationFormFor<"propeller"> {
  return {
    category: "propeller",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId,
        overrides: {},
        acknowledgedQualityWarningCodes: [],
      },
    },
  };
}

export async function loadInitialPropellerPublicationEvaluation({
  providerProductId,
  evaluationService,
}: Readonly<{
  providerProductId: string;
  evaluationService:
    ProviderProductComponentPublicationEvaluationService;
}>): Promise<InitialPropellerPublicationEvaluation> {
  const parsedForm =
    createInitialPropellerPublicationParsedForm(providerProductId);
  const evaluation = await evaluationService.evaluate({
    category: "propeller",
    parsedForm,
  });

  return { parsedForm, evaluation };
}
