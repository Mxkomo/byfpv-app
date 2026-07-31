import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import { structuredSourceToExtractionSpecs } from "../provider-product-structured-spec-source/provider-product-structured-spec-source-adapters";
import {
  MotorStructuredSpecSourceDraftSchema,
  type MotorStructuredSpecSourceDraft,
} from "../provider-product-structured-spec-source/provider-product-structured-spec-source-schema";
import type {
  SaveProviderProductStructuredSpecSourceRepositoryInput,
  SaveProviderProductStructuredSpecSourceResult,
} from "../provider-product-structured-spec-source/provider-product-structured-spec-source-types";
import type {
  MotorVariantCandidate,
  ProviderProductVariantResolution,
  ProviderProductVariantResolutionOrigin,
} from "./provider-product-variant-types";

export type ProviderProductVariantReviewResolutionErrorCode =
  | "invalid-input"
  | "provider-product-not-found"
  | "resolution-not-found"
  | "unsupported-category"
  | "resolution-unavailable"
  | "candidate-not-found"
  | "invalid-candidate"
  | "structured-source-conflict"
  | "repository-error";

export class ProviderProductVariantReviewResolutionError extends Error {
  constructor(
    readonly code: ProviderProductVariantReviewResolutionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ProviderProductVariantReviewResolutionError";
  }
}

export type ProviderProductVariantReviewResolutionContext = Readonly<{
  providerProductId: string;
  classificationCategory: string | null;
  reviewStatus: "pending" | "approved" | "rejected";
  resolution: ProviderProductVariantResolution | null;
  currentMotorStructuredSource: Readonly<{
    revision: number;
    extractionId: string;
    sourceSnapshotId: string | null;
  }> | null;
}>;

export type SaveProviderProductVariantReviewDecisionInput = Readonly<{
  providerProductId: string;
  previousStatus: ProviderProductVariantResolution["status"];
  status: "resolved" | "ambiguous";
  resolvedCandidate: MotorVariantCandidate | null;
  resolutionOrigin: Extract<
    ProviderProductVariantResolutionOrigin,
    "review-manual-resolution" | "review-manual-cancellation"
  >;
  decidedAt: Date;
}>;

export type ProviderProductVariantReviewResolutionTransaction = Readonly<{
  getContextForUpdate(
    providerProductId: string,
  ): Promise<ProviderProductVariantReviewResolutionContext | null>;
  saveMotorStructuredSource(
    input: SaveProviderProductStructuredSpecSourceRepositoryInput<"motor">,
  ): Promise<SaveProviderProductStructuredSpecSourceResult<"motor">>;
  saveDecision(
    input: SaveProviderProductVariantReviewDecisionInput,
  ): Promise<ProviderProductVariantResolution>;
}>;

export type ProviderProductVariantReviewResolutionRepository = Readonly<{
  withTransaction<T>(
    operation: (
      transaction: ProviderProductVariantReviewResolutionTransaction,
    ) => Promise<T>,
  ): Promise<T>;
}>;

export type ResolveProviderProductMotorVariantResult = Readonly<{
  providerProductId: string;
  changed: boolean;
  status: "resolved";
  resolvedCandidate: MotorVariantCandidate;
  structuredSourceRevision: number;
  extractionId: string;
  reviewStatus: "pending" | "approved" | "rejected";
}>;

export type CancelProviderProductMotorVariantResolutionResult = Readonly<{
  providerProductId: string;
  changed: boolean;
  status: "ambiguous";
  reviewStatus: "pending" | "approved" | "rejected";
}>;

export function createMotorVariantCandidateKey(
  candidate: MotorVariantCandidate,
) {
  return [
    "motor-candidate-v1",
    candidate.kv ?? "none",
    candidate.batteryCells ?? "none",
    encodeURIComponent(candidate.motorSize ?? "none"),
  ].join(":");
}

function sameMotorVariantCandidate(
  left: MotorVariantCandidate | null,
  right: MotorVariantCandidate,
) {
  return Boolean(
    left &&
      left.kv === right.kv &&
      left.batteryCells === right.batteryCells &&
      left.motorSize === right.motorSize,
  );
}

export function motorVariantCandidateToStructuredSourceDraft(
  candidate: MotorVariantCandidate,
) {
  const motorSizeMatch = candidate.motorSize?.match(
    /^([1-5]\d)(0[2-9]|[12]\d)$/,
  );
  const draft = {
    ...(candidate.kv === null ? {} : { kv: candidate.kv }),
    ...(candidate.batteryCells === null
      ? {}
      : {
          min_battery_cells: candidate.batteryCells,
          max_battery_cells: candidate.batteryCells,
        }),
    ...(motorSizeMatch
      ? {
          stator_width_mm: Number(motorSizeMatch[1]),
          stator_height_mm: Number(motorSizeMatch[2]),
        }
      : {}),
  };
  const parsed = MotorStructuredSpecSourceDraftSchema.safeParse(draft);

  if (!parsed.success) {
    throw new ProviderProductVariantReviewResolutionError(
      "invalid-candidate",
      "Le candidat technique détecté ne permet pas de créer une source Motor valide.",
    );
  }

  return parsed.data;
}

export type MotorResolvedCandidateStructuredSourceConflict = Readonly<{
  field:
    | "kv"
    | "min_battery_cells"
    | "max_battery_cells"
    | "stator_width_mm"
    | "stator_height_mm";
  expected: number;
  actual: number;
  message: string;
}>;

const MOTOR_RESOLVED_CANDIDATE_FIELD_LABELS = {
  kv: "Le KV",
  min_battery_cells: "La batterie minimale",
  max_battery_cells: "La batterie maximale",
  stator_width_mm: "La largeur du stator",
  stator_height_mm: "La hauteur du stator",
} as const;

export function findMotorResolvedCandidateStructuredSourceConflicts({
  candidate,
  specifications,
}: Readonly<{
  candidate: MotorVariantCandidate;
  specifications: MotorStructuredSpecSourceDraft;
}>): readonly MotorResolvedCandidateStructuredSourceConflict[] {
  const constraints = motorVariantCandidateToStructuredSourceDraft(candidate);

  return (
    [
      "kv",
      "min_battery_cells",
      "max_battery_cells",
      "stator_width_mm",
      "stator_height_mm",
    ] as const
  ).flatMap((field) => {
    const expected = constraints[field];
    const actual = specifications[field];

    if (
      expected === undefined ||
      actual === undefined ||
      actual === expected
    ) {
      return [];
    }

    return [
      {
        field,
        expected,
        actual,
        message: `${MOTOR_RESOLVED_CANDIDATE_FIELD_LABELS[field]} de la source structurée ne correspond pas à la variante résolue.`,
      },
    ];
  });
}

export async function saveProviderProductMotorManualStructuredSpecSource({
  repository,
  providerProductId,
  draft,
  clock = { now: () => new Date() },
}: Readonly<{
  repository: ProviderProductVariantReviewResolutionRepository;
  providerProductId: string;
  draft: MotorStructuredSpecSourceDraft;
  clock?: Readonly<{ now(): Date }>;
}>) {
  const normalizedProviderProductId = providerProductId.trim();
  const parsed = MotorStructuredSpecSourceDraftSchema.safeParse(draft);

  if (!normalizedProviderProductId || !parsed.success) {
    throw new ProviderProductVariantReviewResolutionError(
      "invalid-input",
      "La source structurée du moteur est invalide.",
    );
  }

  return repository.withTransaction(async (transaction) => {
    const context = await transaction.getContextForUpdate(
      normalizedProviderProductId,
    );

    if (!context) {
      throw new ProviderProductVariantReviewResolutionError(
        "provider-product-not-found",
        "Le produit fournisseur est introuvable.",
      );
    }

    if (context.classificationCategory !== "motor") {
      throw new ProviderProductVariantReviewResolutionError(
        "unsupported-category",
        "Seuls les produits classifiés Motor peuvent être édités ici.",
      );
    }

    const resolvedCandidate =
      context.resolution?.status === "resolved"
        ? context.resolution.resolvedCandidate
        : null;
    const conflicts = resolvedCandidate
      ? findMotorResolvedCandidateStructuredSourceConflicts({
          candidate: resolvedCandidate,
          specifications: parsed.data,
        })
      : [];

    if (conflicts.length > 0) {
      throw new ProviderProductVariantReviewResolutionError(
        "structured-source-conflict",
        "Les spécifications saisies contredisent la variante fournisseur résolue.",
      );
    }

    const sourceSnapshotId =
      context.currentMotorStructuredSource?.sourceSnapshotId ??
      context.resolution?.sourceSnapshotId ??
      null;
    const now = clock.now();

    return transaction.saveMotorStructuredSource({
      providerProductId: normalizedProviderProductId,
      category: "motor",
      sourceVersion: "motor-draft-v1",
      draft: parsed.data,
      extractionSpecs: structuredSourceToExtractionSpecs("motor", parsed.data),
      createdBy: "review-manual-spec-edit",
      extractedAt: now,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      sourceSnapshotId,
    });
  });
}

function requireMotorResolutionContext(
  context: ProviderProductVariantReviewResolutionContext | null,
) {
  if (!context) {
    throw new ProviderProductVariantReviewResolutionError(
      "provider-product-not-found",
      "Le produit fournisseur est introuvable.",
    );
  }

  if (context.classificationCategory !== "motor") {
    throw new ProviderProductVariantReviewResolutionError(
      "unsupported-category",
      "Seuls les produits classifiés Motor peuvent être résolus ici.",
    );
  }

  if (!context.resolution) {
    throw new ProviderProductVariantReviewResolutionError(
      "resolution-not-found",
      "Aucune résolution de variantes n’est disponible pour ce produit.",
    );
  }

  return { ...context, resolution: context.resolution };
}

export async function resolveProviderProductMotorVariant({
  repository,
  providerProductId,
  candidateKey,
  clock = { now: () => new Date() },
}: Readonly<{
  repository: ProviderProductVariantReviewResolutionRepository;
  providerProductId: string;
  candidateKey: string;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<ResolveProviderProductMotorVariantResult> {
  const normalizedProviderProductId = providerProductId.trim();
  const normalizedCandidateKey = candidateKey.trim();

  if (!normalizedProviderProductId || !normalizedCandidateKey) {
    throw new ProviderProductVariantReviewResolutionError(
      "invalid-input",
      "Le produit et le candidat technique sont requis.",
    );
  }

  return repository.withTransaction(async (transaction) => {
    const context = requireMotorResolutionContext(
      await transaction.getContextForUpdate(normalizedProviderProductId),
    );

    if (
      context.resolution.status !== "ambiguous" &&
      context.resolution.status !== "resolved"
    ) {
      throw new ProviderProductVariantReviewResolutionError(
        "resolution-unavailable",
        "Cette résolution de variantes ne peut pas être sélectionnée.",
      );
    }

    if (
      context.resolution.status === "resolved" &&
      context.resolution.resolvedVariantId !== null
    ) {
      throw new ProviderProductVariantReviewResolutionError(
        "resolution-unavailable",
        "Cette résolution utilise un véritable variant fournisseur et ne peut pas être remplacée par un candidat détecté.",
      );
    }

    const candidate = context.resolution.candidates.find(
      (value) => createMotorVariantCandidateKey(value) === normalizedCandidateKey,
    );

    if (!candidate) {
      throw new ProviderProductVariantReviewResolutionError(
        "candidate-not-found",
        "Le candidat technique demandé n’appartient pas à la résolution courante.",
      );
    }

    if (
      context.resolution.status === "resolved" &&
      context.resolution.resolvedVariantId === null &&
      sameMotorVariantCandidate(
        context.resolution.resolvedCandidate,
        candidate,
      )
    ) {
      if (!context.currentMotorStructuredSource) {
        throw new ProviderProductVariantReviewResolutionError(
          "repository-error",
          "La résolution courante ne possède aucune source Motor associée.",
        );
      }

      return {
        providerProductId: context.providerProductId,
        changed: false,
        status: "resolved",
        resolvedCandidate: candidate,
        structuredSourceRevision: context.currentMotorStructuredSource.revision,
        extractionId: context.currentMotorStructuredSource.extractionId,
        reviewStatus: context.reviewStatus,
      };
    }

    if (!context.resolution.sourceSnapshotId) {
      throw new ProviderProductVariantReviewResolutionError(
        "repository-error",
        "La résolution ne référence aucune observation fournisseur.",
      );
    }

    const decidedAt = clock.now();
    const draft = motorVariantCandidateToStructuredSourceDraft(candidate);
    const sourceResult = await transaction.saveMotorStructuredSource({
      providerProductId: context.providerProductId,
      category: "motor",
      sourceVersion: "motor-draft-v1",
      draft,
      extractionSpecs: structuredSourceToExtractionSpecs("motor", draft),
      createdBy: "review-manual-resolution",
      extractedAt: decidedAt,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      sourceSnapshotId: context.resolution.sourceSnapshotId,
      forceRevision: true,
    });

    await transaction.saveDecision({
      providerProductId: context.providerProductId,
      previousStatus: context.resolution.status,
      status: "resolved",
      resolvedCandidate: candidate,
      resolutionOrigin: "review-manual-resolution",
      decidedAt,
    });

    return {
      providerProductId: context.providerProductId,
      changed: true,
      status: "resolved",
      resolvedCandidate: candidate,
      structuredSourceRevision: sourceResult.source.revision,
      extractionId: sourceResult.extractionId,
      reviewStatus: context.reviewStatus,
    };
  });
}

export async function cancelProviderProductMotorVariantResolution({
  repository,
  providerProductId,
  clock = { now: () => new Date() },
}: Readonly<{
  repository: ProviderProductVariantReviewResolutionRepository;
  providerProductId: string;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<CancelProviderProductMotorVariantResolutionResult> {
  const normalizedProviderProductId = providerProductId.trim();

  if (!normalizedProviderProductId) {
    throw new ProviderProductVariantReviewResolutionError(
      "invalid-input",
      "Le produit fournisseur est requis.",
    );
  }

  return repository.withTransaction(async (transaction) => {
    const context = requireMotorResolutionContext(
      await transaction.getContextForUpdate(normalizedProviderProductId),
    );

    if (context.resolution.status === "ambiguous") {
      return {
        providerProductId: context.providerProductId,
        changed: false,
        status: "ambiguous",
        reviewStatus: context.reviewStatus,
      };
    }

    if (context.resolution.status !== "resolved") {
      throw new ProviderProductVariantReviewResolutionError(
        "resolution-unavailable",
        "Cette résolution ne peut pas être annulée.",
      );
    }

    await transaction.saveDecision({
      providerProductId: context.providerProductId,
      previousStatus: context.resolution.status,
      status: "ambiguous",
      resolvedCandidate: null,
      resolutionOrigin: "review-manual-cancellation",
      decidedAt: clock.now(),
    });

    return {
      providerProductId: context.providerProductId,
      changed: true,
      status: "ambiguous",
      reviewStatus: context.reviewStatus,
    };
  });
}
