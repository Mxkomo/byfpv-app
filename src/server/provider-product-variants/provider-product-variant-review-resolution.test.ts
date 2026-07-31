import { describe, expect, it } from "vitest";
import type {
  SaveProviderProductStructuredSpecSourceRepositoryInput,
  SaveProviderProductStructuredSpecSourceResult,
} from "../provider-product-structured-spec-source/provider-product-structured-spec-source-types";
import type {
  ProviderProductVariantResolution,
} from "./provider-product-variant-types";
import {
  cancelProviderProductMotorVariantResolution,
  createMotorVariantCandidateKey,
  ProviderProductVariantReviewResolutionError,
  resolveProviderProductMotorVariant,
  saveProviderProductMotorManualStructuredSpecSource,
  type ProviderProductVariantReviewResolutionContext,
  type ProviderProductVariantReviewResolutionRepository,
  type SaveProviderProductVariantReviewDecisionInput,
} from "./provider-product-variant-review-resolution";

const candidates = [
  { kv: 2750, batteryCells: 4, motorSize: "2207" },
  { kv: 1750, batteryCells: 6, motorSize: "2207" },
] as const;
const firstDecisionAt = new Date("2026-07-31T15:00:00.000Z");

function resolution(
  overrides: Partial<ProviderProductVariantResolution> = {},
): ProviderProductVariantResolution {
  return {
    providerProductId: "product-1",
    status: "ambiguous",
    candidates,
    resolvedVariantId: null,
    resolvedCandidate: null,
    sourceSnapshotId: "snapshot-2",
    analyzerVersion: "motor-variants-v1",
    resolutionOrigin: "analyzer",
    updatedAt: new Date("2026-07-31T14:00:00.000Z"),
    ...overrides,
  };
}

function createRepository({
  classificationCategory = "motor",
  reviewStatus = "pending",
  initialResolution = resolution(),
  failDecision = false,
}: {
  classificationCategory?: string | null;
  reviewStatus?: "pending" | "approved" | "rejected";
  initialResolution?: ProviderProductVariantResolution | null;
  failDecision?: boolean;
} = {}) {
  const state = {
    context: {
      providerProductId: "product-1",
      classificationCategory,
      reviewStatus,
      resolution: initialResolution,
      currentMotorStructuredSource: {
        revision: 2,
        extractionId: "historical-extraction-2750",
        sourceSnapshotId: "snapshot-2" as string | null,
      },
    } satisfies ProviderProductVariantReviewResolutionContext,
    sourceRevision: 2,
    extractions: [
      { id: "historical-extraction-2750", draft: { kv: 2750 } },
    ] as Array<{ id: string; draft: unknown }>,
    sourceEvents: [{ revision: 2, extractionId: "historical-extraction-2750" }],
    sourceInputs: [] as SaveProviderProductStructuredSpecSourceRepositoryInput<"motor">[],
    resolutionEvents: [] as SaveProviderProductVariantReviewDecisionInput[],
  };

  const repository: ProviderProductVariantReviewResolutionRepository = {
    async withTransaction(operation) {
      const draft = structuredClone(state);
      const result = await operation({
        async getContextForUpdate(providerProductId) {
          return providerProductId === draft.context.providerProductId
            ? draft.context
            : null;
        },
        async saveMotorStructuredSource(
          input: SaveProviderProductStructuredSpecSourceRepositoryInput<"motor">,
        ): Promise<SaveProviderProductStructuredSpecSourceResult<"motor">> {
          draft.sourceInputs.push(input);
          draft.sourceRevision += 1;
          const extractionId = `extraction-${draft.sourceRevision}`;
          draft.extractions.push({ id: extractionId, draft: input.draft });
          draft.sourceEvents.push({
            revision: draft.sourceRevision,
            extractionId,
          });
          draft.context.currentMotorStructuredSource = {
            revision: draft.sourceRevision,
            extractionId,
            sourceSnapshotId: input.sourceSnapshotId,
          };
          return {
            source: {
              id: "source-1",
              providerProductId: input.providerProductId,
              category: "motor",
              sourceVersion: "motor-draft-v1",
              revision: draft.sourceRevision,
              currentExtractionId: extractionId,
              sourceSnapshotId: input.sourceSnapshotId,
              specs: input.draft,
              createdBy: input.createdBy,
              createdAt: input.extractedAt,
              updatedAt: input.extractedAt,
            },
            extractionId,
            extractorVersion: input.extractorVersion,
            changed: true,
          };
        },
        async saveDecision(input) {
          if (failDecision) {
            throw new Error("decision failure");
          }
          const current = draft.context.resolution;
          if (!current) throw new Error("missing resolution");
          const next = resolution({
            ...current,
            status: input.status,
            resolvedVariantId: null,
            resolvedCandidate: input.resolvedCandidate,
            resolutionOrigin: input.resolutionOrigin,
            updatedAt: input.decidedAt,
          });
          draft.context.resolution = next;
          draft.resolutionEvents.push(input);
          return next;
        },
      });
      Object.assign(state, draft);
      return result;
    },
  };

  return { repository, state };
}

describe("résolution Review d'un candidat Motor", () => {
  it("résout un candidat persisté et crée une nouvelle source conservative", async () => {
    const store = createRepository();
    const result = await resolveProviderProductMotorVariant({
      repository: store.repository,
      providerProductId: "product-1",
      candidateKey: createMotorVariantCandidateKey(candidates[1]),
      clock: { now: () => firstDecisionAt },
    });

    expect(result).toMatchObject({
      changed: true,
      status: "resolved",
      resolvedCandidate: candidates[1],
      structuredSourceRevision: 3,
      reviewStatus: "pending",
    });
    expect(store.state.context.resolution).toMatchObject({
      status: "resolved",
      resolvedVariantId: null,
      resolvedCandidate: candidates[1],
      resolutionOrigin: "review-manual-resolution",
    });
    expect(store.state.extractions).toHaveLength(2);
    expect(store.state.extractions[0]).toEqual({
      id: "historical-extraction-2750",
      draft: { kv: 2750 },
    });
    expect(store.state.extractions[1]?.draft).toEqual({
      kv: 1750,
      min_battery_cells: 6,
      max_battery_cells: 6,
      stator_width_mm: 22,
      stator_height_mm: 7,
    });
    expect(store.state.sourceInputs[0]).toMatchObject({
      createdBy: "review-manual-resolution",
      sourceSnapshotId: "snapshot-2",
      forceRevision: true,
    });
    expect(store.state.resolutionEvents[0]?.previousStatus).toBe("ambiguous");
    expect(store.state.context.reviewStatus).toBe("pending");
  });

  it("refuse une candidateKey inconnue sans faire confiance aux specs client", async () => {
    const store = createRepository();

    await expect(
      resolveProviderProductMotorVariant({
        repository: store.repository,
        providerProductId: "product-1",
        candidateKey: "motor-candidate-v1:9999:12:fake",
      }),
    ).rejects.toMatchObject({ code: "candidate-not-found" });
    expect(store.state.sourceRevision).toBe(2);
    expect(store.state.resolutionEvents).toHaveLength(0);
  });

  it.each([
    ["unavailable", createRepository({ initialResolution: resolution({ status: "unavailable", candidates: [] }) })],
    ["non Motor", createRepository({ classificationCategory: "propeller" })],
  ])("refuse le cas %s", async (_label, store) => {
    await expect(
      resolveProviderProductMotorVariant({
        repository: store.repository,
        providerProductId: "product-1",
        candidateKey: createMotorVariantCandidateKey(candidates[0]),
      }),
    ).rejects.toBeInstanceOf(ProviderProductVariantReviewResolutionError);
    expect(store.state.sourceRevision).toBe(2);
  });

  it("ne remplace jamais un véritable SKU fournisseur par un candidat détecté", async () => {
    const store = createRepository({
      initialResolution: resolution({
        status: "resolved",
        resolvedVariantId: "provider-variant-1",
        resolvedCandidate: null,
      }),
    });

    await expect(
      resolveProviderProductMotorVariant({
        repository: store.repository,
        providerProductId: "product-1",
        candidateKey: createMotorVariantCandidateKey(candidates[0]),
      }),
    ).rejects.toMatchObject({ code: "resolution-unavailable" });
    expect(store.state.sourceRevision).toBe(2);
    expect(store.state.resolutionEvents).toHaveLength(0);
  });

  it("est idempotent lorsque le même candidat est déjà résolu", async () => {
    const store = createRepository({
      initialResolution: resolution({
        status: "resolved",
        resolvedCandidate: candidates[1],
        resolutionOrigin: "review-manual-resolution",
      }),
    });

    const result = await resolveProviderProductMotorVariant({
      repository: store.repository,
      providerProductId: "product-1",
      candidateKey: createMotorVariantCandidateKey(candidates[1]),
    });

    expect(result.changed).toBe(false);
    expect(store.state.sourceRevision).toBe(2);
    expect(store.state.extractions).toHaveLength(1);
    expect(store.state.resolutionEvents).toHaveLength(0);
  });

  it("versionne une nouvelle décision lorsque le reviewer change de candidat", async () => {
    const store = createRepository({
      initialResolution: resolution({
        status: "resolved",
        resolvedCandidate: candidates[1],
        resolutionOrigin: "review-manual-resolution",
      }),
    });

    await resolveProviderProductMotorVariant({
      repository: store.repository,
      providerProductId: "product-1",
      candidateKey: createMotorVariantCandidateKey(candidates[0]),
      clock: { now: () => firstDecisionAt },
    });

    expect(store.state.sourceRevision).toBe(3);
    expect(store.state.sourceEvents).toHaveLength(2);
    expect(store.state.context.resolution?.resolvedCandidate).toEqual(
      candidates[0],
    );
    expect(store.state.resolutionEvents).toHaveLength(1);
  });

  it("annule atomiquement toute la transaction si la décision échoue", async () => {
    const store = createRepository({ failDecision: true });

    await expect(
      resolveProviderProductMotorVariant({
        repository: store.repository,
        providerProductId: "product-1",
        candidateKey: createMotorVariantCandidateKey(candidates[1]),
      }),
    ).rejects.toThrow("decision failure");
    expect(store.state.sourceRevision).toBe(2);
    expect(store.state.extractions).toHaveLength(1);
    expect(store.state.context.resolution?.status).toBe("ambiguous");
  });

  it("permet d'annuler sans supprimer la source résolue historique", async () => {
    const store = createRepository({
      initialResolution: resolution({
        status: "resolved",
        resolvedCandidate: candidates[1],
        resolutionOrigin: "review-manual-resolution",
      }),
    });

    const result = await cancelProviderProductMotorVariantResolution({
      repository: store.repository,
      providerProductId: "product-1",
      clock: { now: () => firstDecisionAt },
    });

    expect(result).toMatchObject({ changed: true, status: "ambiguous" });
    expect(store.state.context.resolution).toMatchObject({
      status: "ambiguous",
      resolvedCandidate: null,
      resolutionOrigin: "review-manual-cancellation",
    });
    expect(store.state.sourceRevision).toBe(2);
    expect(store.state.extractions).toHaveLength(1);
    expect(store.state.resolutionEvents[0]?.previousStatus).toBe("resolved");
  });
});

describe("édition manuelle d’une source Motor résolue", () => {
  const resolvedStore = () =>
    createRepository({
      initialResolution: resolution({
        status: "resolved",
        resolvedCandidate: candidates[1],
        resolutionOrigin: "review-manual-resolution",
      }),
    });
  const compatibleDraft = {
    kv: 1750,
    min_battery_cells: 6,
    max_battery_cells: 6,
    stator_width_mm: 22,
    stator_height_mm: 7,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 31,
  } as const;

  it.each([
    ["KV", { ...compatibleDraft, kv: 2750 }],
    [
      "batterie",
      {
        ...compatibleDraft,
        min_battery_cells: 4,
        max_battery_cells: 4,
      },
    ],
    ["stator", { ...compatibleDraft, stator_width_mm: 23 }],
  ])("refuse une contradiction %s sans créer de révision", async (_label, draft) => {
    const store = resolvedStore();

    await expect(
      saveProviderProductMotorManualStructuredSpecSource({
        repository: store.repository,
        providerProductId: "product-1",
        draft,
      }),
    ).rejects.toMatchObject({
      code: "structured-source-conflict",
      message:
        "Les spécifications saisies contredisent la variante fournisseur résolue.",
    });
    expect(store.state.sourceRevision).toBe(2);
    expect(store.state.sourceEvents).toHaveLength(1);
    expect(store.state.context.resolution?.resolvedCandidate).toEqual(
      candidates[1],
    );
  });

  it("accepte les champs non contraints et versionne la source uniquement", async () => {
    const store = resolvedStore();

    const result = await saveProviderProductMotorManualStructuredSpecSource({
      repository: store.repository,
      providerProductId: "product-1",
      draft: compatibleDraft,
      clock: { now: () => firstDecisionAt },
    });

    expect(result).toMatchObject({ changed: true, source: { revision: 3 } });
    expect(store.state.sourceInputs[0]).toMatchObject({
      createdBy: "review-manual-spec-edit",
      sourceSnapshotId: "snapshot-2",
      draft: compatibleDraft,
    });
    expect(store.state.context.reviewStatus).toBe("pending");
    expect(store.state.context.resolution).toMatchObject({
      status: "resolved",
      resolvedCandidate: candidates[1],
    });
    expect(store.state.resolutionEvents).toHaveLength(0);
  });

  it("ne fabrique aucune contrainte pour une résolution par véritable SKU", async () => {
    const store = createRepository({
      initialResolution: resolution({
        status: "resolved",
        resolvedVariantId: "provider-variant-1",
        resolvedCandidate: null,
        resolutionOrigin: "review-manual-resolution",
      }),
    });

    await expect(
      saveProviderProductMotorManualStructuredSpecSource({
        repository: store.repository,
        providerProductId: "product-1",
        draft: { ...compatibleDraft, kv: 2750 },
      }),
    ).resolves.toMatchObject({ changed: true });
  });
});
