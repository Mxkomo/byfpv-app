import { describe, expect, it, vi } from "vitest";
import {
  saveFcEscStackStructuredSpecSource,
  saveProviderProductMotorStructuredSpecSourceFromExtraction,
  saveProviderProductStructuredSpecSource,
} from "./provider-product-structured-spec-source";
import type { ProviderProductStructuredSpecSourceRepository } from "./provider-product-structured-spec-source-types";

const draft = {
  draftSourceVersion: "fc-esc-stack-draft-v1" as const,
  bundleType: "fc-esc-stack" as const,
  integrationMode: "two-board-stack" as const,
  brand: "SpeedyBee",
  model: "F7 V3",
  slug: "speedybee-f7-v3",
  description: null,
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 23,
  items: {
    flightController: {
      controller_type: "F7",
      mcu: "STM32F722",
      gyro: "ICM42688P",
      uart_count: 6,
      motor_output_count: 8,
      min_battery_cells: 3,
      max_battery_cells: 6,
      mount_pattern_mm: "30.5x30.5",
      firmware: "Betaflight",
      has_osd: true,
      blackbox_storage_mb: 16,
      has_barometer: true,
      fc_weight_grams: 8,
    },
    esc: {
      esc_type: "4-in-1",
      motor_output_count: 4,
      continuous_current_amps: 50,
      burst_current_amps: 60,
      min_battery_cells: 3,
      max_battery_cells: 6,
      mount_pattern_mm: "30.5x30.5",
      firmware: "AM32",
      power_connector_type: "XT60",
      esc_weight_grams: 15,
    },
  },
};

function createRepositoryMock() {
  return {
    getSource: vi.fn(),
    saveSourceAndExtraction: vi.fn(),
    getFcEscStackSource: vi.fn(),
    saveFcEscStackSourceAndExtraction: vi.fn(),
  } satisfies ProviderProductStructuredSpecSourceRepository;
}

describe("structured spec source", () => {
  it("validates then persists FC ESC source through the generic lifecycle", async () => {
    const repository = createRepositoryMock();
    repository.saveSourceAndExtraction.mockResolvedValue({
      source: {},
      extractionId: "extraction-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });

    const result = await saveFcEscStackStructuredSpecSource({
      repository,
      input: { providerProductId: "product-1", draft },
      clock: { now: () => new Date("2026-07-24T00:00:00Z") },
    });

    expect(result.extractionId).toBe("extraction-1");
    expect(repository.saveSourceAndExtraction).toHaveBeenCalledWith(
      expect.objectContaining({
        providerProductId: "product-1",
        category: "fc-esc-stack",
        sourceVersion: "fc-esc-stack-draft-v1",
        extractorVersion: "spec-rules-v3",
        draft,
      }),
    );
  });

  it("persists a single-component category with its registered schema", async () => {
    const repository = createRepositoryMock();
    repository.saveSourceAndExtraction.mockResolvedValue({
      source: {},
      extractionId: "motor-extraction-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    const motorDraft = {
      stator_width_mm: 22,
      stator_height_mm: 7,
      kv: 1950,
      mount_pattern_mm: "16x16",
      propeller_mount_type: "M5",
      shaft_diameter_mm: 5,
      motor_weight_grams: 31,
      min_battery_cells: 4,
      max_battery_cells: 6,
    };

    await saveProviderProductStructuredSpecSource({
      repository,
      input: {
        providerProductId: "product-2",
        category: "motor",
        draft: motorDraft,
      },
    });

    expect(repository.saveSourceAndExtraction).toHaveBeenCalledWith(
      expect.objectContaining({
        providerProductId: "product-2",
        category: "motor",
        sourceVersion: "motor-draft-v1",
        draft: motorDraft,
        extractionSpecs: expect.objectContaining({
          kv: expect.objectContaining({ value: 1950, confidence: "high" }),
          motorWeightGrams: expect.objectContaining({ value: 31 }),
        }),
      }),
    );
  });

  it("rejects an incomplete draft before repository access", async () => {
    const repository = createRepositoryMock();

    await expect(
      saveFcEscStackStructuredSpecSource({
        repository,
        input: {
          providerProductId: "product-1",
          draft: { ...draft, totalWeightGrams: null },
        },
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });

    expect(repository.saveSourceAndExtraction).not.toHaveBeenCalled();
  });

  it("crée une source Motor partielle sans inventer les champs absents", async () => {
    const repository = createRepositoryMock();
    repository.saveSourceAndExtraction.mockResolvedValue({
      source: {},
      extractionId: "motor-extraction-1",
      extractorVersion: "spec-rules-v3",
      changed: true,
    });
    const kv = {
      value: 1950,
      confidence: "high" as const,
      evidence: "1950KV dans le titre fournisseur",
    };

    await saveProviderProductMotorStructuredSpecSourceFromExtraction({
      repository,
      providerProductId: "product-2",
      sourceSnapshotId: "snapshot-2",
      specs: { kv },
      clock: { now: () => new Date("2026-07-31T10:00:00Z") },
    });

    expect(repository.saveSourceAndExtraction).toHaveBeenCalledWith({
      providerProductId: "product-2",
      category: "motor",
      sourceVersion: "motor-draft-v1",
      draft: { kv: 1950 },
      extractionSpecs: { kv },
      createdBy: "aliexpress-import",
      extractedAt: new Date("2026-07-31T10:00:00Z"),
      extractorVersion: "spec-rules-v3",
      sourceSnapshotId: "snapshot-2",
    });
  });

  it("ne remplace jamais une source issue d’une décision Review manuelle", async () => {
    const repository = createRepositoryMock();
    const currentSource = {
      id: "source-motor-1",
      providerProductId: "product-2",
      category: "motor" as const,
      sourceVersion: "motor-draft-v1" as const,
      revision: 3,
      currentExtractionId: "manual-extraction-3",
      sourceSnapshotId: "snapshot-2",
      specs: {
        kv: 1750,
        stator_width_mm: 22,
        stator_height_mm: 7,
        min_battery_cells: 6,
        max_battery_cells: 6,
      },
      createdBy: "review-manual-resolution",
      createdAt: new Date("2026-07-31T10:00:00Z"),
      updatedAt: new Date("2026-07-31T10:00:00Z"),
    };
    repository.getSource.mockResolvedValue(currentSource);

    const result =
      await saveProviderProductMotorStructuredSpecSourceFromExtraction({
        repository,
        providerProductId: "product-2",
        sourceSnapshotId: "snapshot-3",
        specs: {
          kv: { value: 2750, confidence: "high", evidence: "2750KV" },
          inputCellMin: { value: 4, confidence: "high", evidence: "4S" },
          inputCellMax: { value: 4, confidence: "high", evidence: "4S" },
        },
      });

    expect(result).toMatchObject({
      changed: false,
      extractionId: "manual-extraction-3",
      source: { revision: 3, specs: { kv: 1750 } },
    });
    expect(repository.saveSourceAndExtraction).not.toHaveBeenCalled();
  });

  it("refuse une extraction Motor vide", async () => {
    const repository = createRepositoryMock();

    await expect(
      saveProviderProductMotorStructuredSpecSourceFromExtraction({
        repository,
        providerProductId: "product-2",
        sourceSnapshotId: "snapshot-2",
        specs: {},
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });

    expect(repository.saveSourceAndExtraction).not.toHaveBeenCalled();
  });
});
