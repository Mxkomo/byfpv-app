import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import { ProviderProductStructuredSpecSourceError } from "./provider-product-structured-spec-source-errors";
import { getProviderProductStructuredSpecSourceDefinition } from "./provider-product-structured-spec-source-registry";
import type {
  ProviderProductStructuredSpecSourceCategory,
  ProviderProductStructuredSpecSourceRepository,
  SaveFcEscStackStructuredSpecSourceInput,
  SaveProviderProductStructuredSpecSourceInput,
} from "./provider-product-structured-spec-source-types";
import type { MotorSpecs } from "../product-spec-extraction/product-spec-types";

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
    sourceSnapshotId: input.sourceSnapshotId?.trim() || null,
    expectedSourceContext: input.expectedSourceContext,
    ...(input.frameConfigurationResolutionEventId === undefined
      ? {}
      : {
          frameConfigurationResolutionEventId:
            input.frameConfigurationResolutionEventId,
        }),
  });
}

export function motorStructuredSpecSourceDraftFromExtraction(specs: MotorSpecs) {
  return {
    ...(specs.statorDiameterMm
      ? { stator_width_mm: specs.statorDiameterMm.value }
      : {}),
    ...(specs.statorHeightMm
      ? { stator_height_mm: specs.statorHeightMm.value }
      : {}),
    ...(specs.kv ? { kv: specs.kv.value } : {}),
    ...(specs.mountPatternMm
      ? { mount_pattern_mm: specs.mountPatternMm.value }
      : {}),
    ...(specs.propellerMountType
      ? { propeller_mount_type: specs.propellerMountType.value }
      : {}),
    ...(specs.shaftDiameterMm
      ? { shaft_diameter_mm: specs.shaftDiameterMm.value }
      : {}),
    ...(specs.motorWeightGrams
      ? { motor_weight_grams: specs.motorWeightGrams.value }
      : {}),
    ...(specs.inputCellMin
      ? { min_battery_cells: specs.inputCellMin.value }
      : {}),
    ...(specs.inputCellMax
      ? { max_battery_cells: specs.inputCellMax.value }
      : {}),
  };
}

export async function saveProviderProductMotorStructuredSpecSourceFromExtraction({
  repository,
  providerProductId,
  sourceSnapshotId,
  specs,
  createdBy = "aliexpress-import",
  clock = { now: () => new Date() },
}: {
  repository: ProviderProductStructuredSpecSourceRepository;
  providerProductId: string;
  sourceSnapshotId: string;
  specs: MotorSpecs;
  createdBy?: string;
  clock?: Readonly<{ now(): Date }>;
}) {
  const definition = getProviderProductStructuredSpecSourceDefinition("motor");
  const parsed = definition.schema.safeParse(
    motorStructuredSpecSourceDraftFromExtraction(specs),
  );

  if (!providerProductId.trim() || !sourceSnapshotId.trim() || !parsed.success) {
    throw new ProviderProductStructuredSpecSourceError(
      "invalid-input",
      "L’extraction Motor ne permet pas de créer une source structurée.",
      parsed.success ? [] : issues(parsed.error.issues),
    );
  }

  const currentSource = await repository.getSource(
    providerProductId.trim(),
    "motor",
  );

  if (
    currentSource?.createdBy?.startsWith("review-manual-") &&
    currentSource.currentExtractionId
  ) {
    return Object.freeze({
      source: currentSource,
      extractionId: currentSource.currentExtractionId,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      changed: false,
    });
  }

  return repository.saveSourceAndExtraction({
    providerProductId: providerProductId.trim(),
    category: "motor",
    sourceVersion: definition.sourceVersion,
    draft: parsed.data,
    extractionSpecs: specs,
    createdBy,
    extractedAt: clock.now(),
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    sourceSnapshotId: sourceSnapshotId.trim(),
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
