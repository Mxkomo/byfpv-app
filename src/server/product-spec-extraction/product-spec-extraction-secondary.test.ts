import { describe, expect, it } from "vitest";
import { createInMemoryProductSpecExtractionRepository } from "./in-memory-product-spec-repository";
import { runProductSpecExtractionBatch } from "./product-spec-extraction";
import {
  extractProductSpecs,
  FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
} from "./product-spec-extractor";
import type {
  SupportedProductSpecCategory,
} from "./product-spec-types";

const extractedAt = new Date("2026-07-14T17:20:00.000Z");

function createProduct(
  id: string,
  classificationCategory: SupportedProductSpecCategory | "unknown",
  title: string | null,
  rawPayload: Record<string, unknown> = {},
) {
  return {
    id,
    provider: "aliexpress" as const,
    externalProductId: id,
    title,
    rawPayload,
    classificationCategory,
  };
}

function expectNoRawPayload(value: unknown) {
  const serialized = JSON.stringify(value);

  expect(serialized).not.toContain("rawPayload");
  expect(serialized).not.toContain("product_title");
}

describe("product spec extraction secondary shared helpers", () => {
  it("normalise une frequence GHz en MHz", () => {
    const result = extractProductSpecs({
      category: "video-transmitter",
      title: "5.8GHz Analog VTX",
    });

    expect(result.specs.frequencyMhz?.value).toBe(5800);
  });

  it("conserve une frequence MHz", () => {
    const result = extractProductSpecs({
      category: "radio-receiver",
      title: "ELRS receiver 915MHz",
    });

    expect(result.specs.frequencyMhz?.value).toBe(915);
  });

  it("distingue RP-SMA avant SMA", () => {
    const result = extractProductSpecs({
      category: "video-antenna",
      title: "5.8GHz RHCP antenna RP-SMA",
    });

    expect(result.specs.connector?.value).toBe("rp-sma");
  });

  it("normalise UFL en u.fl", () => {
    const result = extractProductSpecs({
      category: "video-transmitter",
      title: "Analog VTX 5.8GHz UFL",
    });

    expect(result.specs.connector?.value).toBe("u.fl");
    expect(result.specs.connector?.evidence).toBe("ufl");
  });

  it("normalise le systeme video de maniere deterministe", () => {
    const input = {
      category: "fpv-camera" as const,
      title: "DJI O3 FPV Camera",
    };

    expect(extractProductSpecs(input).specs.videoSystem?.value).toBe("dji");
    expect(extractProductSpecs(input)).toEqual(extractProductSpecs(input));
  });

  it("produit le meme resultat pour la meme entree", () => {
    const input = {
      category: "gps-module" as const,
      title: "u-blox M10 GPS UART I2C",
    };

    expect(extractProductSpecs(input)).toEqual(extractProductSpecs(input));
  });
});

describe("product spec extraction radio receiver", () => {
  it("extrait ELRS", () => {
    const result = extractProductSpecs({
      category: "radio-receiver",
      title: "ELRS 2.4GHz Nano Receiver",
    });

    expect(result.specs.protocol?.value).toBe("elrs");
  });

  it("extrait ExpressLRS", () => {
    const result = extractProductSpecs({
      category: "radio-receiver",
      title: "ExpressLRS receiver 2.4 GHz",
    });

    expect(result.specs.protocol?.value).toBe("elrs");
    expect(result.specs.protocol?.evidence).toBe("expresslrs");
  });

  it("extrait Crossfire", () => {
    const result = extractProductSpecs({
      category: "radio-receiver",
      title: "TBS Crossfire Nano RX",
    });

    expect(result.specs.protocol?.value).toBe("crossfire");
  });

  it("convertit 2.4GHz en 2400", () => {
    const result = extractProductSpecs({
      category: "radio-receiver",
      title: "ELRS 2.4GHz Nano Receiver",
    });

    expect(result.specs.frequencyMhz?.value).toBe(2400);
  });

  it("extrait 915MHz", () => {
    const result = extractProductSpecs({
      category: "radio-receiver",
      title: "ELRS receiver 915MHz",
    });

    expect(result.specs.frequencyMhz?.value).toBe(915);
  });

  it("ignore un conflit de protocoles", () => {
    const result = extractProductSpecs({
      category: "radio-receiver",
      title: "ELRS Crossfire compatible receiver",
    });

    expect(result.specs.protocol).toBeUndefined();
  });
});

describe("product spec extraction video transmitter", () => {
  it("extrait analog explicite", () => {
    const result = extractProductSpecs({
      category: "video-transmitter",
      title: "5.8GHz Analog VTX 800mW MMCX",
    });

    expect(result.specs.videoSystem?.value).toBe("analog");
  });

  it("extrait DJI et O3", () => {
    const dji = extractProductSpecs({
      category: "video-transmitter",
      title: "DJI Air Unit video transmitter",
    });
    const o3 = extractProductSpecs({
      category: "video-transmitter",
      title: "O3 Air Unit VTX",
    });
    const vista = extractProductSpecs({
      category: "video-transmitter",
      title: "Vista VTX",
    });

    expect(dji.specs.videoSystem?.value).toBe("dji");
    expect(o3.specs.videoSystem?.value).toBe("dji");
    expect(vista.specs.videoSystem?.value).toBe("dji");
    expect(vista.specs.videoSystem?.evidence).toBe("vista");
  });

  it("extrait Walksnail et Avatar", () => {
    const walksnail = extractProductSpecs({
      category: "video-transmitter",
      title: "Walksnail Avatar VTX",
    });
    const avatar = extractProductSpecs({
      category: "video-transmitter",
      title: "Avatar VTX",
    });

    expect(walksnail.specs.videoSystem?.value).toBe("walksnail");
    expect(avatar.specs.videoSystem?.evidence).toBe("avatar");
  });

  it("extrait HDZero", () => {
    const result = extractProductSpecs({
      category: "video-transmitter",
      title: "HDZero race VTX",
    });

    expect(result.specs.videoSystem?.value).toBe("hdzero");
  });

  it("extrait 5.8GHz", () => {
    const result = extractProductSpecs({
      category: "video-transmitter",
      title: "Analog 5.8GHz VTX",
    });

    expect(result.specs.frequencyMhz?.value).toBe(5800);
  });

  it("extrait 800mW", () => {
    const result = extractProductSpecs({
      category: "video-transmitter",
      title: "Analog VTX up to 800mW",
    });

    expect(result.specs.outputPowerMw?.value).toBe(800);
  });

  it("convertit 1W en 1000mW", () => {
    const result = extractProductSpecs({
      category: "video-transmitter",
      title: "Analog VTX 1W",
    });

    expect(result.specs.outputPowerMw?.value).toBe(1000);
  });

  it("ignore plusieurs puissances concurrentes", () => {
    const result = extractProductSpecs({
      category: "video-transmitter",
      title: "Analog VTX 25/100/400/800mW",
    });

    expect(result.specs.outputPowerMw).toBeUndefined();
  });
});

describe("product spec extraction FPV camera", () => {
  it("extrait analog explicite", () => {
    const result = extractProductSpecs({
      category: "fpv-camera",
      title: "Analog nano FPV camera",
    });

    expect(result.specs.videoSystem?.value).toBe("analog");
  });

  it("extrait DJI et O3", () => {
    const result = extractProductSpecs({
      category: "fpv-camera",
      title: "DJI O3 FPV Camera",
    });

    expect(result.specs.videoSystem?.value).toBe("dji");
  });

  it("extrait Walksnail", () => {
    const result = extractProductSpecs({
      category: "fpv-camera",
      title: "Walksnail Avatar camera",
    });

    expect(result.specs.videoSystem?.value).toBe("walksnail");
  });

  it("extrait HDZero", () => {
    const result = extractProductSpecs({
      category: "fpv-camera",
      title: "HDZero nano camera",
    });

    expect(result.specs.videoSystem?.value).toBe("hdzero");
  });

  it("extrait nano", () => {
    const result = extractProductSpecs({
      category: "fpv-camera",
      title: "nano FPV camera",
    });

    expect(result.specs.formFactor?.value).toBe("nano");
    expect(result.specs.formFactor?.evidence).toBe("nano fpv camera");
  });

  it("extrait micro et mini avec contexte valide", () => {
    const micro = extractProductSpecs({
      category: "fpv-camera",
      title: "micro FPV camera",
    });
    const mini = extractProductSpecs({
      category: "fpv-camera",
      title: "FPV camera mini",
    });
    const microphone = extractProductSpecs({
      category: "fpv-camera",
      title: "FPV camera microphone board",
    });

    expect(micro.specs.formFactor?.value).toBe("micro");
    expect(mini.specs.formFactor?.value).toBe("mini");
    expect(microphone.specs.formFactor).toBeUndefined();
  });
});

describe("product spec extraction video antenna", () => {
  it("extrait 5.8GHz", () => {
    const result = extractProductSpecs({
      category: "video-antenna",
      title: "5.8GHz RHCP FPV Antenna RP-SMA",
    });

    expect(result.specs.frequencyMhz?.value).toBe(5800);
  });

  it("extrait 2.4GHz", () => {
    const result = extractProductSpecs({
      category: "video-antenna",
      title: "2.4GHz linear FPV antenna",
    });

    expect(result.specs.frequencyMhz?.value).toBe(2400);
  });

  it("extrait RHCP", () => {
    const result = extractProductSpecs({
      category: "video-antenna",
      title: "5.8GHz RHCP FPV antenna",
    });

    expect(result.specs.polarization?.value).toBe("rhcp");
    expect(result.specs.polarization?.evidence).toBe("rhcp");
  });

  it("extrait LHCP", () => {
    const result = extractProductSpecs({
      category: "video-antenna",
      title: "5.8GHz LHCP FPV antenna",
    });

    expect(result.specs.polarization?.value).toBe("lhcp");
  });

  it("ignore un conflit RHCP LHCP", () => {
    const result = extractProductSpecs({
      category: "video-antenna",
      title: "5.8GHz RHCP LHCP antenna set",
    });

    expect(result.specs.polarization).toBeUndefined();
  });

  it("extrait MMCX", () => {
    const result = extractProductSpecs({
      category: "video-antenna",
      title: "5.8GHz RHCP antenna MMCX",
    });

    expect(result.specs.connector?.value).toBe("mmcx");
  });

  it("distingue RP-SMA de SMA", () => {
    const result = extractProductSpecs({
      category: "video-antenna",
      title: "5.8GHz RHCP FPV Antenna RP-SMA",
    });

    expect(result.specs.connector?.value).toBe("rp-sma");
    expect(result.specs.connector?.value).not.toBe("sma");
  });
});

describe("product spec extraction GPS module", () => {
  it("extrait M10", () => {
    const result = extractProductSpecs({
      category: "gps-module",
      title: "u-blox M10 GPS UART I2C",
    });

    expect(result.specs.chipset?.value).toBe("M10");
  });

  it("extrait NEO-M8N", () => {
    const result = extractProductSpecs({
      category: "gps-module",
      title: "NEO-M8N GPS module",
    });

    expect(result.specs.chipset?.value).toBe("M8N");
    expect(result.specs.chipset?.evidence).toBe("neo-m8n");
  });

  it("extrait M10Q", () => {
    const result = extractProductSpecs({
      category: "gps-module",
      title: "M10Q GPS module",
    });

    expect(result.specs.chipset?.value).toBe("M10Q");
  });

  it("extrait UART et I2C dans un ordre deterministe", () => {
    const result = extractProductSpecs({
      category: "gps-module",
      title: "u-blox M10 GPS I2C UART",
    });
    const canList = extractProductSpecs({
      category: "gps-module",
      title: "GPS UART I2C CAN",
    });

    expect(result.specs.communicationInterfaces?.value).toEqual(["uart", "i2c"]);
    expect(canList.specs.communicationInterfaces?.value).toEqual([
      "uart",
      "i2c",
      "can",
    ]);
  });

  it("ignore une reference arbitraire comme chipset", () => {
    const result = extractProductSpecs({
      category: "gps-module",
      title: "BN-220 GPS module UART",
    });
    const canVerb = extractProductSpecs({
      category: "gps-module",
      title: "M10 GPS module can work with Betaflight UART",
    });

    expect(result.specs.chipset).toBeUndefined();
    expect(canVerb.specs.communicationInterfaces?.value).toContain("uart");
    expect(canVerb.specs.communicationInterfaces?.value).not.toContain("can");
  });
});

describe("product spec extraction buzzer", () => {
  it("extrait self-powered vrai", () => {
    const result = extractProductSpecs({
      category: "buzzer",
      title: "Self-powered FPV Buzzer",
    });

    expect(result.specs.selfPowered?.value).toBe(true);
  });

  it("extrait built-in battery vrai", () => {
    const result = extractProductSpecs({
      category: "buzzer",
      title: "FPV buzzer with built-in battery",
    });

    expect(result.specs.selfPowered?.value).toBe(true);
  });

  it("extrait passive buzzer faux", () => {
    const result = extractProductSpecs({
      category: "buzzer",
      title: "Passive buzzer 5V",
    });

    expect(result.specs.selfPowered?.value).toBe(false);
  });

  it("extrait 5-12V", () => {
    const result = extractProductSpecs({
      category: "buzzer",
      title: "Self-powered FPV Buzzer 5-12V",
    });
    const single = extractProductSpecs({
      category: "buzzer",
      title: "5V buzzer",
    });
    const textRange = extractProductSpecs({
      category: "buzzer",
      title: "5 to 12V buzzer",
    });
    const duplicateSingle = extractProductSpecs({
      category: "buzzer",
      title: "5V 5V buzzer",
    });
    const conflictingSingles = extractProductSpecs({
      category: "buzzer",
      title: "5V 12V buzzer",
    });
    const conflictingRanges = extractProductSpecs({
      category: "buzzer",
      title: "5-12V 3-6V buzzer",
    });

    expect(result.specs.inputVoltageMinV?.value).toBe(5);
    expect(result.specs.inputVoltageMaxV?.value).toBe(12);
    expect(single.specs.inputVoltageMinV?.value).toBe(5);
    expect(single.specs.inputVoltageMaxV?.value).toBe(5);
    expect(textRange.specs.inputVoltageMinV?.value).toBe(5);
    expect(textRange.specs.inputVoltageMaxV?.value).toBe(12);
    expect(duplicateSingle.specs.inputVoltageMinV?.value).toBe(5);
    expect(duplicateSingle.specs.inputVoltageMaxV?.value).toBe(5);
    expect(conflictingSingles.specs.inputVoltageMinV).toBeUndefined();
    expect(conflictingSingles.specs.inputVoltageMaxV).toBeUndefined();
    expect(conflictingRanges.specs.inputVoltageMinV).toBeUndefined();
    expect(conflictingRanges.specs.inputVoltageMaxV).toBeUndefined();
  });
});

describe("product spec extraction secondary orchestrator and version", () => {
  it("rend une extraction historique eligible pour spec-rules-v3", async () => {
    const product = createProduct("1", "motor", "2207 1750KV brushless motor");
    const store = createInMemoryProductSpecExtractionRepository({
      products: [product],
      extractions: [
        {
          providerProductId: product.id,
          result: extractProductSpecs({
            category: "motor",
            title: product.title,
          }),
          extractedAt,
          extractorVersion: "spec-rules-v1",
        },
      ],
    });

    const products = await store.repository.getProductsToExtract({
      limit: 10,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    expect(products.map((item) => item.id)).toEqual(["1"]);
  });

  it("ne retraite pas spec-rules-v3", async () => {
    const product = createProduct("1", "video-transmitter", "Analog VTX 800mW");
    const store = createInMemoryProductSpecExtractionRepository({
      products: [product],
      extractions: [
        {
          providerProductId: product.id,
          result: extractProductSpecs({
            category: "video-transmitter",
            title: product.title,
          }),
          extractedAt,
          extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        },
      ],
    });

    await expect(
      store.repository.getProductsToExtract({
        limit: 10,
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    ).resolves.toEqual([]);
  });

  it("conserve l'historique v1 apres v3", async () => {
    const product = createProduct("1", "motor", "2207 1750KV brushless motor");
    const store = createInMemoryProductSpecExtractionRepository({
      products: [product],
      extractions: [
        {
          providerProductId: product.id,
          result: extractProductSpecs({
            category: "motor",
            title: product.title,
          }),
          extractedAt,
          extractorVersion: "spec-rules-v1",
        },
      ],
    });

    await runProductSpecExtractionBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => extractedAt },
    });

    expect(store.extractions.map((item) => item.extractorVersion).sort()).toEqual([
      "spec-rules-v1",
      "spec-rules-v3",
    ]);
  });

  it("traite un batch de categorie secondaire", async () => {
    const store = createInMemoryProductSpecExtractionRepository({
      products: [
        createProduct("1", "buzzer", "Self-powered FPV Buzzer 5-12V"),
      ],
    });
    const summary = await runProductSpecExtractionBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => extractedAt },
    });

    expect(summary.processedCount).toBe(1);
    expect(summary.extractedProductCount).toBe(1);
    expect(store.extractions[0]?.result.category).toBe("buzzer");
  });

  it("ne retourne aucun raw payload dans le resume", async () => {
    const store = createInMemoryProductSpecExtractionRepository({
      products: [
        createProduct("1", "fpv-camera", "DJI O3 FPV Camera", {
          product_title: "raw title",
        }),
      ],
    });
    const summary = await runProductSpecExtractionBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => extractedAt },
    });

    expectNoRawPayload(summary);
    expect(summary).not.toHaveProperty("products");
  });

  it("ne selectionne pas un produit unknown", async () => {
    const store = createInMemoryProductSpecExtractionRepository({
      products: [createProduct("1", "unknown", "unknown bundle")],
    });
    const summary = await runProductSpecExtractionBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => extractedAt },
    });

    expect(summary.processedCount).toBe(0);
    expect(summary.skippedUnsupportedCategoryCount).toBe(0);
    expect(store.extractions).toEqual([]);
  });
});
