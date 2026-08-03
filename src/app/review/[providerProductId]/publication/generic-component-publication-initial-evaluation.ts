import type { BuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";
import {
  describeCatalogField,
  type GenericPublicationCategoryConfig,
} from "@/server/generic-component-publication/generic-component-publication-config";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "@/server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";
import type { DraftField } from "@/server/provider-publication-readiness";
import type { AvailableComponentPublicationCategory } from "@/server/component-publication-registry";

export type InitialGenericPublicationEvaluation<
  K extends AvailableComponentPublicationCategory,
> = Readonly<{
  parsedForm: ParsedProviderProductComponentPublicationFormFor<K>;
  evaluation: ProviderProductComponentPublicationEvaluationResultFor<K>;
}>;

export function createInitialGenericPublicationParsedForm<
  K extends AvailableComponentPublicationCategory,
>(
  category: K,
  providerProductId: string,
): ParsedProviderProductComponentPublicationFormFor<K> {
  return {
    category,
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId,
        overrides: {},
        acknowledgedQualityWarnings: [],
      },
    },
  } as unknown as ParsedProviderProductComponentPublicationFormFor<K>;
}

export async function loadInitialGenericPublicationEvaluation<
  K extends AvailableComponentPublicationCategory,
>({
  category,
  providerProductId,
  evaluationService,
}: Readonly<{
  category: K;
  providerProductId: string;
  evaluationService: ProviderProductComponentPublicationEvaluationService;
}>): Promise<InitialGenericPublicationEvaluation<K>> {
  const parsedForm = createInitialGenericPublicationParsedForm(
    category,
    providerProductId,
  );
  const evaluation = await evaluationService.evaluate({
    category,
    parsedForm,
  } as never);

  return { parsedForm, evaluation };
}

function draftFieldValue<T>(field: DraftField<T>): T | undefined {
  return field.status === "missing" ? undefined : field.value;
}

export function resolveGenericStructuredSpecDraftFromEvaluation<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  evaluation: Readonly<{
    draft: Readonly<{
      specifications: Record<string, DraftField<unknown>>;
    }>;
  }>,
): TSpecs | null {
  const shape = (
    config.specsSchema as unknown as {
      shape?: Record<string, import("zod").ZodTypeAny>;
    }
  ).shape;

  if (!shape) {
    return null;
  }

  const draftInput: Record<string, unknown> = {};

  for (const field of config.specificationFields) {
    const { nullable } = describeCatalogField(shape[field]);
    const value = draftFieldValue(evaluation.draft.specifications[field]);
    draftInput[field] = nullable ? (value ?? null) : value;
  }

  const parsed = config.specsSchema.safeParse(draftInput);

  return parsed.success ? parsed.data : null;
}
