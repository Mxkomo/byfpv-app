import { describe, expect, it, vi } from "vitest";
import { createInMemoryProviderProductVariantResolutionRepository } from "./in-memory-provider-product-variant-resolution-repository";
import { parseProviderProductVariantReprocessingCliArgs } from "./provider-product-variant-reprocessing-cli";
import {
  reprocessProviderProductVariants,
  type ProviderProductVariantReprocessingSource,
  type ProviderProductVariantReprocessingSourceRepository,
} from "./provider-product-variant-reprocessing";

const observedAt = new Date("2026-07-31T12:30:00.000Z");

function createSource(
  overrides: Partial<ProviderProductVariantReprocessingSource> = {},
): ProviderProductVariantReprocessingSource {
  return {
    providerProductId: "cca741ad-c270-4a95-8a44-cd909f294c81",
    provider: "aliexpress",
    externalProductId: "1005005611180263",
    title:
      "IFlight-Moteur FPV Unibell XING2 2207, 2750KV 4S / 1750KV 6S, avec arbre en alliage de titane de 5mm",
    snapshotTitle:
      "IFlight-Moteur FPV Unibell XING2 2207, 2750KV 4S / 1750KV 6S",
    classificationCategory: "motor",
    sourceSnapshotId: "snapshot-2",
    ...overrides,
  };
}

function createSourceRepository(
  source: ProviderProductVariantReprocessingSource | null,
) {
  const getSource = vi.fn(async () => source);
  return {
    repository: { getSource } satisfies ProviderProductVariantReprocessingSourceRepository,
    getSource,
  };
}

describe("provider product variant local reprocessing", () => {
  it("cible un produit par externalProductId sans réseau", async () => {
    const source = createSourceRepository(createSource());
    const resolutions = createInMemoryProviderProductVariantResolutionRepository();

    const result = await reprocessProviderProductVariants({
      sourceRepository: source.repository,
      resolutionRepository: resolutions.repository,
      input: {
        provider: "aliexpress",
        externalProductId: "1005005611180263",
      },
      clock: { now: () => observedAt },
    });

    expect(source.getSource).toHaveBeenCalledWith({
      provider: "aliexpress",
      providerProductId: undefined,
      externalProductId: "1005005611180263",
    });
    expect(result).toMatchObject({
      status: "ambiguous",
      changed: true,
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
    });
    expect(resolutions.resolutions.get(result.providerProductId)).toMatchObject({
      status: "ambiguous",
      resolvedVariantId: null,
      sourceSnapshotId: "snapshot-2",
    });
  });

  it("est idempotent sur le même snapshot et la même décision", async () => {
    const source = createSourceRepository(createSource());
    const resolutions = createInMemoryProviderProductVariantResolutionRepository();
    const input = {
      provider: "aliexpress" as const,
      providerProductId: "cca741ad-c270-4a95-8a44-cd909f294c81",
    };

    const first = await reprocessProviderProductVariants({
      sourceRepository: source.repository,
      resolutionRepository: resolutions.repository,
      input,
      clock: { now: () => observedAt },
    });
    const second = await reprocessProviderProductVariants({
      sourceRepository: source.repository,
      resolutionRepository: resolutions.repository,
      input,
      clock: { now: () => new Date("2026-07-31T13:30:00.000Z") },
    });

    expect(first.changed).toBe(true);
    expect(second.changed).toBe(false);
    expect(resolutions.resolutions.size).toBe(1);
    expect(resolutions.resolutionEvents).toHaveLength(1);
    expect(resolutions.resolutions.get(first.providerProductId)?.updatedAt).toEqual(
      observedAt,
    );
  });

  it("utilise le titre du snapshot local lorsque le titre courant manque", async () => {
    const source = createSourceRepository(createSource({ title: null }));
    const resolutions = createInMemoryProviderProductVariantResolutionRepository();

    const result = await reprocessProviderProductVariants({
      sourceRepository: source.repository,
      resolutionRepository: resolutions.repository,
      input: { provider: "aliexpress", externalProductId: "1005005611180263" },
    });

    expect(result.status).toBe("ambiguous");
    expect(result.candidates).toHaveLength(2);
  });

  it("ne crée pas de résolution Motor pour un produit non Motor", async () => {
    const source = createSourceRepository(
      createSource({ classificationCategory: "unknown" }),
    );
    const resolutions = createInMemoryProviderProductVariantResolutionRepository();

    const result = await reprocessProviderProductVariants({
      sourceRepository: source.repository,
      resolutionRepository: resolutions.repository,
      input: { provider: "aliexpress", externalProductId: "1005005611180263" },
    });

    expect(result).toMatchObject({ status: "not-required", changed: false });
    expect(resolutions.resolutions.size).toBe(0);
  });

  it("ne touche pas à une ancienne source structurée", async () => {
    const historicalSource = {
      revision: 2,
      currentExtractionId: "historical-kv-2750",
      specs: { kv: 2750 },
    };
    const before = structuredClone(historicalSource);
    const source = createSourceRepository(createSource());
    const resolutions = createInMemoryProviderProductVariantResolutionRepository();

    await reprocessProviderProductVariants({
      sourceRepository: source.repository,
      resolutionRepository: resolutions.repository,
      input: { provider: "aliexpress", externalProductId: "1005005611180263" },
    });

    expect(historicalSource).toEqual(before);
  });

  it("préserve la décision manuelle même si le nouveau titre ne contient plus 1750KV", async () => {
    const source = createSourceRepository(
      createSource({
        title: "XING2 2207 motor 2750KV 4S",
        snapshotTitle: "XING2 2207 motor 2750KV 4S",
        sourceSnapshotId: "snapshot-3",
      }),
    );
    const resolutions = createInMemoryProviderProductVariantResolutionRepository();
    await resolutions.repository.saveResolution({
      providerProductId: createSource().providerProductId,
      status: "resolved",
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolvedVariantId: null,
      resolvedCandidate: { kv: 1750, batteryCells: 6, motorSize: "2207" },
      sourceSnapshotId: "snapshot-2",
      analyzerVersion: "motor-variants-v1",
      resolutionOrigin: "review-manual-resolution",
      observedAt,
    });

    const result = await reprocessProviderProductVariants({
      sourceRepository: source.repository,
      resolutionRepository: resolutions.repository,
      input: { provider: "aliexpress", externalProductId: "1005005611180263" },
    });

    expect(result).toMatchObject({
      status: "resolved",
      changed: false,
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
    });
    expect(resolutions.resolutions.get(result.providerProductId)).toMatchObject({
      status: "resolved",
      resolvedCandidate: { kv: 1750, batteryCells: 6, motorSize: "2207" },
      resolutionOrigin: "review-manual-resolution",
    });
    expect(resolutions.resolutionEvents).toHaveLength(1);
  });
});

describe("provider product variant reprocessing CLI", () => {
  it("parse la cible par external product id", () => {
    expect(
      parseProviderProductVariantReprocessingCliArgs([
        "--provider",
        "aliexpress",
        "--external-product-id",
        "1005005611180263",
      ]),
    ).toEqual({
      provider: "aliexpress",
      providerProductId: undefined,
      externalProductId: "1005005611180263",
    });
  });

  it("refuse une cible absente ou double", () => {
    expect(() =>
      parseProviderProductVariantReprocessingCliArgs([
        "--provider",
        "aliexpress",
      ]),
    ).toThrow("Usage");
    expect(() =>
      parseProviderProductVariantReprocessingCliArgs([
        "--provider",
        "aliexpress",
        "--provider-product-id",
        "product-1",
        "--external-product-id",
        "external-1",
      ]),
    ).toThrow("Usage");
  });
});
