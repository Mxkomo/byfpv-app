import { describe, expect, it, vi } from "vitest";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import {
  evaluateFrameRepublicationPreparation,
  getFrameRepublicationPreparation,
  republishProviderProductFramePublication,
} from "./frame-republication";
import type {
  FrameRepublicationRepository,
  FrameRepublicationSnapshot,
  FrameRepublicationTransaction,
  RepublishFrameInput,
} from "./frame-republication-types";

const ids = {
  product: "c036bb35-0ba1-410b-8637-aeea2a534fb7",
  publication: "9ea59158-be82-4381-8be9-72680617d36d",
  component: "ae4dabc1-b595-4ca4-bc5f-693a86f2b943",
  snapshot: "6cd1c695-72f2-413d-98f3-567bb5cd5449",
  resolutionEvent: "ac412aaf-aa54-4e93-bf4b-ee207ed9d124",
  source: "7eeea70d-1e22-4aaf-b46a-f5797dbaa4b6",
  sourceEvent: "a410c176-b1ef-499c-991e-4548d4c18735",
  extraction: "6f6cb37d-bb9b-4b99-a6da-4abc3ebcf0fe",
  republishEvent: "21000000-0000-4000-8000-000000000001",
} as const;

const specs: FrameSpecifications = {
  frame_format: "squashed-x",
  digital_vtx_mount_patterns_mm: null,
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16", "19x19"],
  stack_mount_patterns_mm: ["30.5x30.5"],
  camera_widths_mm: [20],
  frame_weight_grams: 165.1,
};

const extractionSpecs = {
  frameFormat: { value: "squashed-x", evidence: "human", confidence: "high" },
  wheelbaseMm: { value: 225, evidence: "human", confidence: "high" },
  supportedPropSizeIn: { value: 5, evidence: "human", confidence: "high" },
  motorMountPatternsMm: { value: ["16x16", "19x19"], evidence: "human", confidence: "high" },
  stackMountPatternsMm: { value: ["30.5x30.5"], evidence: "human", confidence: "high" },
  cameraWidthsMm: { value: [20], evidence: "human", confidence: "high" },
  frameWeightGrams: { value: 165.1, evidence: "human", confidence: "high" },
};

function snapshot(
  overrides: Partial<FrameRepublicationSnapshot> = {},
): FrameRepublicationSnapshot {
  return {
    product: {
      id: ids.product,
      title: "GEPRC Mark5 O4 Pro DC Wide X 5 inch frame",
      reviewStatus: "approved",
      reviewedCategory: "frame",
      classificationCategory: "frame",
      classificationConfidence: "high",
      classificationScore: 90,
      classificationVersion: "rules-v3",
      sourceSnapshotId: ids.snapshot,
    },
    publication: {
      id: ids.publication,
      providerProductId: ids.product,
      publicComponentId: ids.component,
      status: "withdrawn",
      structuredSpecSourceEventId: "16ba5dd3-6d56-4474-8250-ef15ad5fa8c6",
    },
    component: {
      id: ids.component,
      category: "frame",
      brand: "GEPRC",
      model: "Mark5 O4 Air Unit Pro DC Wide X Arm",
      slug: "geprc-mark5-o4-air-unit-pro-dc-wide-x-arm",
      description: null,
      imageUrl: null,
      specifications: { ...specs, frame_weight_grams: 165 },
      priceCents: null,
      catalogStatus: "withdrawn",
      withdrawnAt: new Date("2026-08-02T17:13:53.646Z"),
    },
    resolution: {
      providerProductId: ids.product,
      selectedConfiguration: "wide-x",
      detectedConfigurations: ["dc", "wide-x"],
      sourceSnapshotId: ids.snapshot,
      analyzerVersion: "frame-commercial-config-v1",
      revision: 1,
      createdBy: "review-manual-frame-configuration",
      createdAt: new Date("2026-08-02T18:07:33.634Z"),
      updatedAt: new Date("2026-08-02T18:07:33.634Z"),
      currentEvent: {
        id: ids.resolutionEvent,
        providerProductId: ids.product,
        selectedConfiguration: "wide-x",
        detectedConfigurations: ["dc", "wide-x"],
        sourceSnapshotId: ids.snapshot,
        analyzerVersion: "frame-commercial-config-v1",
        revision: 1,
        createdBy: "review-manual-frame-configuration",
        createdAt: new Date("2026-08-02T18:07:33.634Z"),
      },
    },
    source: {
      id: ids.source,
      category: "frame",
      revision: 2,
      sourceSnapshotId: ids.snapshot,
      currentExtractionId: ids.extraction,
      frameConfigurationResolutionEventId: ids.resolutionEvent,
      currentEventId: ids.sourceEvent,
      currentEventSourceSnapshotId: ids.snapshot,
      specs,
      extraction: {
        id: ids.extraction,
        category: "frame",
        origin: "structured-source",
        extractorVersion: "spec-rules-v3",
        sourceSnapshotId: ids.snapshot,
        specs: extractionSpecs,
      },
    },
    publicationCount: 1,
    activePublicationCount: 0,
    otherActiveLinkedComponentCount: 0,
    ...overrides,
  };
}

function input(overrides: Partial<RepublishFrameInput> = {}): RepublishFrameInput {
  return {
    providerProductId: ids.product,
    expectedPublicationId: ids.publication,
    expectedPublicComponentId: ids.component,
    expectedStructuredSourceRevision: 2,
    expectedSourceSnapshotId: ids.snapshot,
    expectedFrameConfigurationResolutionRevision: 1,
    publicName: "GEPRC Mark5 O4 Pro Wide X",
    publicSlug: "geprc-mark5-o4-pro-wide-x",
    confirmSpecifications: true,
    confirmIdentity: true,
    confirmRepublication: true,
    republishedAt: new Date("2026-08-02T19:00:00.000Z"),
    createdBy: "review-manual-frame-republication",
    ...overrides,
  };
}

function repository(initial = snapshot()) {
  let current = initial;
  const calls: string[] = [];
  let eventId: string | null = null;
  const transaction: FrameRepublicationTransaction = {
    async lockRepublicationState() {
      calls.push("lock-state");
      return current;
    },
    async lockSlugNamespaces(slugs) {
      calls.push(`lock-slugs:${[...slugs].sort().join(",")}`);
    },
    async findComponentBySlug(slug) {
      calls.push(`find-component:${slug}`);
      return null;
    },
    async findAlias(slug) {
      calls.push(`find-alias:${slug}`);
      return null;
    },
    async findEquivalentRepublicationEvent() {
      calls.push("find-event");
      return eventId ? { id: eventId } : null;
    },
    async reactivate(update) {
      calls.push("reactivate");
      eventId = ids.republishEvent;
      current = snapshot({
        ...current,
        publication: {
          ...current.publication!,
          status: "published",
          structuredSpecSourceEventId: update.structuredSpecSourceEventId,
        },
        component: {
          ...current.component!,
          brand: update.brand,
          model: update.model,
          slug: update.newSlug,
          specifications: update.specifications,
          catalogStatus: "active",
          withdrawnAt: null,
        },
        activePublicationCount: 1,
      });
      return { eventId };
    },
  };
  const repo: FrameRepublicationRepository = {
    async getPreparationSnapshot() {
      return current;
    },
    async withTransaction(operation) {
      return operation(transaction);
    },
  };
  return { repo, calls, current: () => current };
}

describe("frame controlled republication", () => {
  it("marks the withdrawn GEPRC state technically eligible", async () => {
    const memory = repository();
    const preparation = await getFrameRepublicationPreparation({
      repository: memory.repo,
      providerProductId: ids.product,
    });
    expect(preparation.eligible).toBe(true);
    expect(preparation.blockers).toEqual([]);
    expect(preparation.specifications?.frame_weight_grams).toBe(165.1);
  });

  it("accepts an extraction whose structured-source event carries the current snapshot", () => {
    const preparation = evaluateFrameRepublicationPreparation(snapshot());
    expect(preparation.eligible).toBe(true);
    expect(preparation.snapshot.source?.currentEventSourceSnapshotId).toBe(ids.snapshot);
    expect(preparation.snapshot.source?.extraction?.sourceSnapshotId).toBe(ids.snapshot);
  });

  it.each([
    [
      "an extraction from an old snapshot",
      {
        source: {
          ...snapshot().source!,
          extraction: {
            ...snapshot().source!.extraction!,
            sourceSnapshotId: "20000000-0000-4000-8000-000000000099",
          },
        },
      },
      "L’extraction canonique appartient à un ancien snapshot fournisseur.",
    ],
    [
      "a structured-source event from an old snapshot",
      {
        source: {
          ...snapshot().source!,
          currentEventSourceSnapshotId: "20000000-0000-4000-8000-000000000099",
        },
      },
      "L’événement de source appartient à un ancien snapshot fournisseur.",
    ],
    [
      "a source and extraction carrying different snapshots",
      {
        source: {
          ...snapshot().source!,
          sourceSnapshotId: ids.snapshot,
          extraction: {
            ...snapshot().source!.extraction!,
            sourceSnapshotId: "20000000-0000-4000-8000-000000000099",
          },
        },
      },
      "L’extraction canonique appartient à un ancien snapshot fournisseur.",
    ],
  ] as const)("blocks %s", (_label, override, blocker) => {
    const preparation = evaluateFrameRepublicationPreparation(snapshot(override));
    expect(preparation.eligible).toBe(false);
    expect(preparation.blockers).toContain(blocker);
  });

  it("blocks a publication linked to another component", () => {
    const preparation = evaluateFrameRepublicationPreparation(snapshot({
      publication: {
        ...snapshot().publication!,
        publicComponentId: "20000000-0000-4000-8000-000000000098",
      },
    }));
    expect(preparation.eligible).toBe(false);
    expect(preparation.blockers).toContain(
      "La publication ne référence pas le composant public chargé.",
    );
  });

  it.each([
    ["publication active", { publication: { ...snapshot().publication!, status: "published" } }],
    ["publication missing", { publication: null, publicationCount: 0 }],
    ["component active", { component: { ...snapshot().component!, catalogStatus: "active" } }],
    ["review pending", { product: { ...snapshot().product!, reviewStatus: "pending" } }],
    ["wrong category", { product: { ...snapshot().product!, reviewedCategory: "motor" } }],
    ["resolution missing", { resolution: null }],
    ["source stale", { source: { ...snapshot().source!, sourceSnapshotId: "20000000-0000-4000-8000-000000000099" } }],
    ["old resolution event", { source: { ...snapshot().source!, frameConfigurationResolutionEventId: "20000000-0000-4000-8000-000000000099" } }],
    ["automatic extraction", { source: { ...snapshot().source!, extraction: { ...snapshot().source!.extraction!, origin: "automatic" } } }],
    ["canonical extraction mismatch", { source: { ...snapshot().source!, extraction: { ...snapshot().source!.extraction!, specs: { ...extractionSpecs, frameWeightGrams: { value: 165, evidence: "old", confidence: "high" } } } } }],
    ["active duplicate", { activePublicationCount: 1 }],
  ] as const)("blocks %s", (_label, override) => {
    expect(evaluateFrameRepublicationPreparation(snapshot(override)).eligible).toBe(false);
  });

  it("keeps other Frame ambiguities blocking after commercial resolution", () => {
    const state = snapshot({
      product: {
        ...snapshot().product!,
        title: "GEPRC Mark5 DC Wide X 5 inch 7 inch frame",
      },
    });
    const preparation = evaluateFrameRepublicationPreparation(state);
    expect(preparation.eligible).toBe(false);
    expect(preparation.blockers).toContain("Une variante technique fournisseur reste ambiguë.");
  });

  it("refuses a stale analyzer resolution", async () => {
    const state = snapshot({
      resolution: {
        ...snapshot().resolution!,
        analyzerVersion: "frame-commercial-config-v0",
      },
    });
    const memory = repository(state);
    await expect(
      republishProviderProductFramePublication({ repository: memory.repo, input: input() }),
    ).rejects.toMatchObject({ code: "stale-resolution" });
    expect(memory.calls).not.toContain("reactivate");
  });

  it("reactivates the same IDs, updates 165 to 165.1 and keeps one logical target", async () => {
    const memory = repository();
    const result = await republishProviderProductFramePublication({
      repository: memory.repo,
      input: input(),
    });
    expect(result).toMatchObject({
      changed: true,
      publicationId: ids.publication,
      publicComponentId: ids.component,
      eventId: ids.republishEvent,
      slug: "geprc-mark5-o4-pro-wide-x",
    });
    expect(result.specifications.frame_weight_grams).toBe(165.1);
    expect(memory.current().component?.model).toBe("Mark5 O4 Pro Wide X");
    expect(memory.current().component?.specifications).toEqual(specs);
    expect(memory.calls.at(-1)).toBe("reactivate");
  });

  it("is idempotent after a successful identical republication", async () => {
    const memory = repository();
    await republishProviderProductFramePublication({ repository: memory.repo, input: input() });
    const second = await republishProviderProductFramePublication({ repository: memory.repo, input: input() });
    expect(second.changed).toBe(false);
    expect(memory.calls.filter((call) => call === "reactivate")).toHaveLength(1);
  });

  it.each(["confirmSpecifications", "confirmIdentity", "confirmRepublication"] as const)(
    "requires %s",
    async (confirmation) => {
      const memory = repository();
      await expect(
        republishProviderProductFramePublication({
          repository: memory.repo,
          input: input({ [confirmation]: false }),
        }),
      ).rejects.toMatchObject({ code: "confirmation-required" });
      expect(memory.calls).toEqual([]);
    },
  );

  it.each([
    ["stale-source", { expectedStructuredSourceRevision: 1 }],
    ["stale-resolution", { expectedFrameConfigurationResolutionRevision: 2 }],
    ["stale-snapshot", { expectedSourceSnapshotId: "20000000-0000-4000-8000-000000000099" }],
  ] as const)("refuses %s before mutation", async (code, override) => {
    const memory = repository();
    await expect(
      republishProviderProductFramePublication({ repository: memory.repo, input: input(override) }),
    ).rejects.toMatchObject({ code });
    expect(memory.calls).not.toContain("reactivate");
  });

  it.each([
    [
      "stale-source",
      snapshot({
        source: {
          ...snapshot().source!,
          extraction: {
            ...snapshot().source!.extraction!,
            sourceSnapshotId: "20000000-0000-4000-8000-000000000099",
          },
        },
      }),
    ],
    [
      "stale-source",
      snapshot({
        source: {
          ...snapshot().source!,
          currentEventSourceSnapshotId: "20000000-0000-4000-8000-000000000099",
        },
      }),
    ],
    [
      "stale-component",
      snapshot({
        publication: {
          ...snapshot().publication!,
          publicComponentId: "20000000-0000-4000-8000-000000000098",
        },
      }),
    ],
  ] as const)("performs no mutation when the locked state fails %s", async (code, state) => {
    const memory = repository(state);
    await expect(
      republishProviderProductFramePublication({ repository: memory.repo, input: input() }),
    ).rejects.toMatchObject({ code });
    expect(memory.calls).not.toContain("reactivate");
  });

  it("rejects a slug conflict before mutation", async () => {
    const memory = repository();
    const transaction = await memory.repo.withTransaction(async (value) => value);
    vi.spyOn(transaction, "findAlias").mockResolvedValue({ componentId: "other" });
    await expect(
      republishProviderProductFramePublication({ repository: memory.repo, input: input() }),
    ).rejects.toMatchObject({ code: "identity-conflict" });
    expect(memory.calls).not.toContain("reactivate");
  });

  it("serializes concurrent calls so only one republication event is created", async () => {
    const memory = repository();
    let queue = Promise.resolve();
    const serialRepository: FrameRepublicationRepository = {
      getPreparationSnapshot: memory.repo.getPreparationSnapshot,
      withTransaction(operation) {
        const result = queue.then(() => memory.repo.withTransaction(operation));
        queue = result.then(() => undefined, () => undefined);
        return result;
      },
    };
    const [first, second] = await Promise.all([
      republishProviderProductFramePublication({ repository: serialRepository, input: input() }),
      republishProviderProductFramePublication({ repository: serialRepository, input: input() }),
    ]);
    expect([first.changed, second.changed].sort()).toEqual([false, true]);
    expect(memory.calls.filter((call) => call === "reactivate")).toHaveLength(1);
  });

  it("leaves no partial state when alias/event persistence fails", async () => {
    const original = snapshot();
    const committed = original;
    const failingRepository: FrameRepublicationRepository = {
      async getPreparationSnapshot() {
        return committed;
      },
      async withTransaction(operation) {
        const transaction: FrameRepublicationTransaction = {
          async lockRepublicationState() {
            return committed;
          },
          async lockSlugNamespaces() {},
          async findComponentBySlug() { return null; },
          async findAlias() { return null; },
          async findEquivalentRepublicationEvent() { return null; },
          async reactivate() {
            const uncommitted = snapshot({
              component: { ...committed.component!, catalogStatus: "active" },
            });
            expect(uncommitted.component?.catalogStatus).toBe("active");
            throw new Error("alias insert failed");
          },
        };
        return operation(transaction);
      },
    };
    await expect(
      republishProviderProductFramePublication({ repository: failingRepository, input: input() }),
    ).rejects.toThrow("alias insert failed");
    expect(committed).toBe(original);
    expect(committed.component?.catalogStatus).toBe("withdrawn");
    expect(committed.publication?.status).toBe("withdrawn");
  });
});
