import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "@/server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";

export type InitialBatteryPublicationEvaluation = Readonly<{
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"battery">;
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"battery">;
}>;

export function createInitialBatteryPublicationParsedForm(
  providerProductId: string,
): ParsedProviderProductComponentPublicationFormFor<"battery"> {
  return {
    category: "battery",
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

export async function loadInitialBatteryPublicationEvaluation({
  providerProductId,
  evaluationService,
}: Readonly<{
  providerProductId: string;
  evaluationService:
    ProviderProductComponentPublicationEvaluationService;
}>): Promise<InitialBatteryPublicationEvaluation> {
  const parsedForm =
    createInitialBatteryPublicationParsedForm(providerProductId);
  const evaluation = await evaluationService.evaluate({
    category: "battery",
    parsedForm,
  });

  return { parsedForm, evaluation };
}
