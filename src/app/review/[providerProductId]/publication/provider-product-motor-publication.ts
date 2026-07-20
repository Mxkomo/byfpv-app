import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../../../../server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "../../../../server/provider-product-component-publication-evaluation";

export type InitialMotorPublicationEvaluation = Readonly<{
  parsedForm: ParsedProviderProductComponentPublicationFormFor<"motor">;
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"motor">;
}>;

export function createInitialMotorPublicationParsedForm(
  providerProductId: string,
): ParsedProviderProductComponentPublicationFormFor<"motor"> {
  return {
    category: "motor",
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

export async function loadInitialMotorPublicationEvaluation({
  providerProductId,
  evaluationService,
}: Readonly<{
  providerProductId: string;
  evaluationService:
    ProviderProductComponentPublicationEvaluationService;
}>): Promise<InitialMotorPublicationEvaluation> {
  const parsedForm =
    createInitialMotorPublicationParsedForm(providerProductId);
  const evaluation = await evaluationService.evaluate({
    category: "motor",
    parsedForm,
  });

  return { parsedForm, evaluation };
}
