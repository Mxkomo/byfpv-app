import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import { ProviderProductStructuredSpecSourceError } from "./provider-product-structured-spec-source-errors";
import { getProviderProductStructuredSpecSourceDefinition } from "./provider-product-structured-spec-source-registry";
import type {
  ProviderProductStructuredSpecSourceCategory,
  ProviderProductStructuredSpecSourceRepository,
  SaveFcEscStackStructuredSpecSourceInput,
  SaveProviderProductStructuredSpecSourceInput,
} from "./provider-product-structured-spec-source-types";

function issues(values: readonly { path: PropertyKey[]; code: string }[]) {
  return Object.freeze(
    values.map((issue) =>
      Object.freeze({
        field: issue.path.length > 0 ? issue.path.join(".") : "draft",
        code: issue.code,
      }),
    ),
  );
}

export async function saveProviderProductStructuredSpecSource<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
>({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: ProviderProductStructuredSpecSourceRepository;
  input: SaveProviderProductStructuredSpecSourceInput<TCategory>;
  clock?: Readonly<{ now(): Date }>;
}) {
  const providerProductId = input.providerProductId.trim();
  const definition = getProviderProductStructuredSpecSourceDefinition(
    input.category,
  );
  const parsed = definition.schema.safeParse(input.draft);

  if (!providerProductId || !parsed.success) {
    throw new ProviderProductStructuredSpecSourceError(
      "invalid-input",
      `La source structurée ${input.category} est invalide.`,
      parsed.success ? [] : issues(parsed.error.issues),
    );
  }

  return repository.saveSourceAndExtraction({
    providerProductId,
    category: input.category,
    sourceVersion: definition.sourceVersion,
    draft: parsed.data,
    extractionSpecs: definition.toExtractionSpecs(parsed.data),
    createdBy: input.createdBy?.trim() || null,
    extractedAt: clock.now(),
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });
}

export function saveFcEscStackStructuredSpecSource({
  repository,
  input,
  clock,
}: {
  repository: ProviderProductStructuredSpecSourceRepository;
  input: SaveFcEscStackStructuredSpecSourceInput;
  clock?: Readonly<{ now(): Date }>;
}) {
  return saveProviderProductStructuredSpecSource({
    repository,
    input: { ...input, category: "fc-esc-stack" },
    clock,
  });
}
