import { describe, expect, it } from "vitest";
import { productSpecExtractionFixtures } from "./__fixtures__/product-spec-extraction-fixtures";
import { createInMemoryProductSpecExtractionRepository } from "./in-memory-product-spec-repository";
import { runProductSpecExtractionBatch } from "./product-spec-extraction";
import {
  collectProductSpecTextFields,
  countExtractedSpecs,
  extractProductSpecs,
  FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  normalizeProductSpecText,
} from "./product-spec-extractor";
import type {
  BatterySpecs,
  EscSpecs,
  FlightControllerSpecs,
  FrameSpecs,
  MotorSpecs,
  ProductSpecExtractionResult,
  PropellerSpecs,
  ProviderProductForSpecExtraction,
  SupportedProductSpecCategory,
} from "./product-spec-types";

const firstDate = new Date("2026-07-14T14:00:00.000Z");

function createProduct(
  id: string,
  classificationCategory: SupportedProductSpecCategory,
  title: string | null,
  rawPayload: Record<string, unknown> = {},
): ProviderProductForSpecExtraction {
  return {
    id,
    provider: "aliexpress",
    externalProductId: id,
    title,
    rawPayload,
    classificationCategory,
  };
}

function extract(
  category: "frame",
  title: string | null,
): { category: "frame"; specs: FrameSpecs };
function extract(
  category: "motor",
  title: string | null,
): { category: "motor"; specs: MotorSpecs };
function extract(
  category: "propeller",
  title: string | null,
): { category: "propeller"; specs: PropellerSpecs };
function extract(
  category: "battery",
  title: string | null,
): { category: "battery"; specs: BatterySpecs };
function extract(
  category: "esc",
  title: string | null,
): { category: "esc"; specs: EscSpecs };
function extract(
  category: "flight-controller",
  title: string | null,
): { category: "flight-controller"; specs: FlightControllerSpecs };
function extract(category: SupportedProductSpecCategory, title: string | null) {
  return extractProductSpecs({ category, title });
}

function specCount(result: ProductSpecExtractionResult) {
  return countExtractedSpecs(result);
}

describe("product spec extraction infrastructure and normalization", () => {
  it("normalise le texte", () => {
    expect(normalizeProductSpecText("  F722   FC  ")).toBe("f722 fc");
  });

  it("conserve les chiffres", () => {
    const text = normalizeProductSpecText("2207 1750KV 6S 30.5x30.5mm");

    expect(text).toContain("2207");
    expect(text).toContain("1750kv");
    expect(text).toContain("6s");
    expect(text).toContain("30.5x30.5mm");
  });

  it("normalise les décimales", () => {
    expect(normalizeProductSpecText("30,5 x 30,5 mm")).toBe("30.5 x 30.5 mm");
  });

  it("utilise uniquement les champs raw autorisés", () => {
    expect(
      collectProductSpecTextFields({
        title: null,
        rawPayload: { product_title: "2207 motor" },
      }),
    ).toEqual(["2207 motor"]);
  });

  it("ignore les champs raw non autorisés", () => {
    expect(
      collectProductSpecTextFields({
        title: null,
        rawPayload: {
          description: "1750KV",
          tracking_id: "secret",
        },
      }),
    ).toEqual([]);
  });

  it("produit une extraction déterministe", () => {
    const input = productSpecExtractionFixtures.motor2207;

    expect(extractProductSpecs(input)).toEqual(extractProductSpecs(input));
  });
});

describe("product spec extraction motor", () => {
  it("extrait 2207", () => {
    const result = extract("motor", "2207 brushless motor");

    expect(result.specs.statorDiameterMm?.value).toBe(22);
    expect(result.specs.statorHeightMm?.value).toBe(7);
  });

  it("extrait 1750KV", () => {
    expect(extract("motor", "1750KV brushless motor").specs.kv?.value).toBe(1750);
  });

  it("ne choisit pas arbitrairement un KV parmi plusieurs variantes", () => {
    const result = extract(
      "motor",
      "XING2 2207, 2750KV 4S / 1750KV 6S brushless motor",
    );

    expect(result.specs.kv).toBeUndefined();
  });

  it("extrait seulement les données non ambiguës du titre Motor réel", () => {
    const result = extract(
      "motor",
      "IFlight-Moteur FPV Unibell XING2 2207, 2750KV 4S / 1750KV 6S, avec arbre en alliage de titane de 5mm",
    );

    expect(result.specs).toMatchObject({
      statorDiameterMm: { value: 22 },
      statorHeightMm: { value: 7 },
      shaftDiameterMm: { value: 5 },
    });
    expect(result.specs.kv).toBeUndefined();
    expect(result.specs.inputCellMin).toBeUndefined();
    expect(result.specs.inputCellMax).toBeUndefined();
  });

  it("conserve un KV répété lorsqu'il représente une seule valeur", () => {
    expect(
      extract("motor", "2207 1950KV motor, option 1950KV").specs.kv?.value,
    ).toBe(1950);
  });

  it("extrait 2207 et 1750KV ensemble", () => {
    const result = extractProductSpecs(productSpecExtractionFixtures.motor2207);

    expect(result.specs).toMatchObject({
      kv: { value: 1750 },
      statorDiameterMm: { value: 22 },
      statorHeightMm: { value: 7 },
    });
  });

  it("extrait un diamètre d’arbre contextualisé et mesuré", () => {
    const result = extract(
      "motor",
      "2207 motor avec arbre en alliage de titane de 5mm",
    );

    expect(result.specs.shaftDiameterMm).toMatchObject({
      value: 5,
      confidence: "high",
    });
  });

  it("ignore un diamètre ambigu également utilisé hors contexte arbre", () => {
    expect(
      extract(
        "motor",
        "motor avec arbre de 5mm et entretoise de 5mm",
      ).specs.shaftDiameterMm,
    ).toBeUndefined();
  });

  it("ignore une mesure sans contexte arbre", () => {
    expect(
      extract("motor", "2207 motor spacer 5mm").specs.shaftDiameterMm,
    ).toBeUndefined();
  });

  it("ignore un diamètre d’arbre sans unité ou hors domaine", () => {
    expect(
      extract("motor", "2207 motor shaft diameter 5").specs.shaftDiameterMm,
    ).toBeUndefined();
    expect(
      extract("motor", "2207 motor shaft diameter 0mm").specs.shaftDiameterMm,
    ).toBeUndefined();
    expect(
      extract("motor", "2207 motor shaft diameter 50mm").specs.shaftDiameterMm,
    ).toBeUndefined();
  });

  it("extrait AT3520 et 900KV", () => {
    const result = extractProductSpecs(productSpecExtractionFixtures.motorAt3520);

    expect(result.specs.kv?.value).toBe(900);
    expect(result.specs.statorDiameterMm?.value).toBe(35);
    expect(result.specs.statorHeightMm?.value).toBe(20);
  });

  it("ne prend pas 2026 comme taille moteur", () => {
    const result = extractProductSpecs(productSpecExtractionFixtures.motorAt3520);

    expect(result.specs.statorDiameterMm?.value).not.toBe(20);
    expect(result.specs.statorHeightMm?.value).not.toBe(26);
  });

  it("ignore des tailles moteur ambiguës", () => {
    const result = extract("motor", "2207 2306 brushless motor 1750KV");

    expect(result.specs.kv?.value).toBe(1750);
    expect(result.specs.statorDiameterMm).toBeUndefined();
    expect(result.specs.statorHeightMm).toBeUndefined();
    expect(
      extract("motor", "SKU3520 replacement part").specs.statorDiameterMm,
    ).toBeUndefined();
    expect(
      extract("motor", "SKU3520 replacement part").specs.statorHeightMm,
    ).toBeUndefined();
    expect(
      extract("motor", "MODEL2207 spare accessory").specs.statorDiameterMm,
    ).toBeUndefined();
    expect(
      extract("motor", "MODEL2207 spare accessory").specs.statorHeightMm,
    ).toBeUndefined();
  });

  it("retourne une extraction vide sans spec moteur", () => {
    expect(specCount(extract("motor", "brushless motor spare screw"))).toBe(0);
  });
});

describe("product spec extraction battery", () => {
  it("extrait 6S", () => {
    expect(extract("battery", "6S FPV battery").specs.cellCount?.value).toBe(6);
  });

  it("extrait 1300mAh", () => {
    expect(extract("battery", "1300mAh battery").specs.capacityMah?.value).toBe(1300);
  });

  it("extrait LiPo", () => {
    expect(extract("battery", "LiPo battery").specs.chemistry?.value).toBe("lipo");
  });

  it("extrait LiHV", () => {
    expect(extract("battery", "LiHV battery").specs.chemistry?.value).toBe("lihv");
  });

  it("extrait plusieurs specs ensemble", () => {
    const result = extractProductSpecs(productSpecExtractionFixtures.battery6s);

    expect(result.specs).toMatchObject({
      cellCount: { value: 6 },
      capacityMah: { value: 1300 },
      chemistry: { value: "lipo" },
    });
  });

  it("évite un faux positif sans spec batterie", () => {
    expect(specCount(extract("battery", "FPV battery strap holder"))).toBe(0);
  });
});

describe("product spec extraction ESC", () => {
  it("extrait 60A", () => {
    expect(extract("esc", "60A ESC").specs.continuousCurrentA?.value).toBe(60);
  });

  it("extrait 4in1", () => {
    expect(extract("esc", "4in1 ESC").specs.architecture?.value).toBe("4in1");
  });

  it("extrait 3-6S", () => {
    const result = extract("esc", "ESC 3-6S");

    expect(result.specs.inputCellMin?.value).toBe(3);
    expect(result.specs.inputCellMax?.value).toBe(6);
  });

  it("distingue le burst", () => {
    const result = extract("esc", "55A ESC 80A Burst");

    expect(result.specs.continuousCurrentA?.value).toBe(55);
    expect(result.specs.burstCurrentA?.value).toBe(80);
  });

  it("gère 4-in-1", () => {
    expect(extract("esc", "4-in-1 ESC").specs.architecture?.value).toBe("4in1");
  });

  it("ignore un conflit de courant continu", () => {
    const result = extract("esc", "45A 55A ESC");

    expect(result.specs.continuousCurrentA).toBeUndefined();
  });

  it("extrait un ESC complet", () => {
    const result = extractProductSpecs(productSpecExtractionFixtures.esc4in1);

    expect(result.specs).toMatchObject({
      continuousCurrentA: { value: 60 },
      inputCellMin: { value: 3 },
      inputCellMax: { value: 6 },
      architecture: { value: "4in1" },
    });
  });
});

describe("product spec extraction flight controller", () => {
  it("extrait F405", () => {
    expect(extract("flight-controller", "F405 flight controller").specs.mcu?.value).toBe("F405");
  });

  it("extrait F722", () => {
    expect(extract("flight-controller", "F722 flight controller").specs.mcu?.value).toBe("F722");
  });

  it("extrait H743", () => {
    expect(extract("flight-controller", "H743 flight controller").specs.mcu?.value).toBe("H743");
  });

  it("extrait un gyro reconnu", () => {
    expect(
      extract("flight-controller", "F722 flight controller BMI270 gyro").specs
        .gyro?.value,
    ).toBe("BMI270");
  });

  it("extrait 30.5x30.5", () => {
    const result = extract("flight-controller", "30.5x30.5mm mounting pattern FC");

    expect(result.specs.mountingPatternMm?.value).toEqual({
      widthMm: 30.5,
      heightMm: 30.5,
    });
  });

  it("extrait 20x20", () => {
    const result = extract("flight-controller", "20x20mm mounting pattern F405");

    expect(result.specs.mountingPatternMm?.value).toEqual({
      widthMm: 20,
      heightMm: 20,
    });
  });

  it("ignore une dimension ambiguë", () => {
    expect(
      extract("flight-controller", "36x36mm board with F405").specs
        .mountingPatternMm,
    ).toBeUndefined();
  });
});

describe("product spec extraction propeller", () => {
  it("extrait un diamètre explicite", () => {
    expect(extract("propeller", "5 inch propeller").specs.diameterIn?.value).toBe(5);
    expect(extract("propeller", "5\" propeller").specs.diameterIn?.value).toBe(5);
    expect(extract("propeller", "5.1\" tri-blade propeller").specs.diameterIn?.value).toBe(5.1);
  });

  it("extrait un pitch explicite", () => {
    expect(extract("propeller", "propeller pitch 4.3").specs.pitchIn?.value).toBe(4.3);
  });

  it("extrait 3-blade", () => {
    expect(extract("propeller", "3-blade propeller").specs.bladeCount?.value).toBe(3);
  });

  it("extrait tri-blade", () => {
    expect(extract("propeller", "tri-blade propeller").specs.bladeCount?.value).toBe(3);
  });

  it("ignore un format compact ambigu", () => {
    const result = extract("propeller", "Gemfan 51466 propeller");

    expect(result.specs.diameterIn).toBeUndefined();
    expect(result.specs.pitchIn).toBeUndefined();
  });
});

describe("product spec extraction frame", () => {
  it("extrait 5 inch", () => {
    expect(extract("frame", "5 inch freestyle frame").specs.supportedPropSizeIn?.value).toBe(5);
    expect(extract("frame", "5\" freestyle frame").specs.supportedPropSizeIn?.value).toBe(5);
  });

  it("extrait 7 inch", () => {
    expect(extract("frame", "7 inch long range frame").specs.supportedPropSizeIn?.value).toBe(7);
    expect(extract("frame", "7\" long range frame").specs.supportedPropSizeIn?.value).toBe(7);
  });

  it("extrait 225mm wheelbase", () => {
    expect(extract("frame", "225mm wheelbase frame").specs.wheelbaseMm?.value).toBe(225);
  });

  it("ignore une épaisseur de bras comme wheelbase", () => {
    expect(extract("frame", "5 inch frame with 6mm arm").specs.wheelbaseMm).toBeUndefined();
  });

  it.each([
    ["True-X FPV frame", "true-x", "true-x"],
    ["Deadcat FPV frame", "deadcat", "deadcat"],
    ["Squashed-X FPV frame", "squashed-x", "squashed-x"],
    ["Cinewhoop FPV frame", "cinewhoop", "cinewhoop"],
  ] as const)(
    "extrait le format fournisseur %s avec sa preuve réelle",
    (title, value, evidence) => {
      const frameFormat = extract("frame", title).specs.frameFormat;

      expect(frameFormat).toEqual({
        value,
        confidence: "high",
        evidence,
      });
      expect(frameFormat?.evidence).not.toContain("\\b");
    },
  );

  it("n'extrait aucun format lorsque plusieurs formats sont présents", () => {
    expect(
      extract("frame", "True-X and deadcat FPV frame").specs.frameFormat,
    ).toBeUndefined();
  });

  it("n'invente aucun format lorsqu'il est absent", () => {
    expect(extract("frame", "5 inch freestyle frame").specs.frameFormat).toBeUndefined();
  });

  it.each([
    ["Weight: 172.4g ± 10g", 172.4],
    ["Weight: 203.0g ± 10g", 203],
    ["Weight: 256g±10g", 256],
    ["Frame weight: 120g +/- 5g", 120],
    ["Weight About 140g (non-3D printed parts included)", 140],
    ["5 inch frame 133g weight", 133],
  ] as const)("lit le poids %s sans prendre la tolérance pour le poids", (title, grams) => {
    expect(extract("frame", title).specs.frameWeightGrams?.value).toBe(grams);
  });

  it("ne lit jamais une tolérance seule comme un poids", () => {
    expect(extract("frame", "5 inch frame ± 10g weight").specs.frameWeightGrams).toBeUndefined();
  });
});

describe("product spec extraction orchestrator and version", () => {
  it("exécute un batch réussi", async () => {
    const store = createInMemoryProductSpecExtractionRepository({
      products: [createProduct("1", "motor", "2207 1750KV brushless motor")],
    });
    const summary = await runProductSpecExtractionBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(summary.processedCount).toBe(1);
    expect(summary.extractedProductCount).toBe(1);
  });

  it("compte une extraction vide", async () => {
    const store = createInMemoryProductSpecExtractionRepository({
      products: [createProduct("1", "motor", "brushless motor spare screw")],
    });
    const summary = await runProductSpecExtractionBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(summary.emptyExtractionCount).toBe(1);
  });

  it("ne retourne aucun raw payload dans le résumé", async () => {
    const store = createInMemoryProductSpecExtractionRepository({
      products: [
        createProduct("1", "battery", "LiPo 6S 1300mAh", {
          product_title: "raw title",
        }),
      ],
    });
    const summary = await runProductSpecExtractionBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(JSON.stringify(summary)).not.toContain("rawPayload");
    expect(summary).not.toHaveProperty("products");
  });

  it("sauvegarde l’extraction", async () => {
    const store = createInMemoryProductSpecExtractionRepository({
      products: [createProduct("1", "esc", "60A 4in1 ESC 3-6S")],
    });

    await runProductSpecExtractionBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(store.extractions[0]?.result.category).toBe("esc");
    expect(store.extractions[0]?.extractorVersion).toBe(
      FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    );
  });

  it("ne retraite pas la même version", async () => {
    const product = createProduct("1", "motor", "2207 1750KV brushless motor");
    const store = createInMemoryProductSpecExtractionRepository({
      products: [product],
      extractions: [
        {
          providerProductId: product.id,
          result: extract("motor", product.title),
          extractedAt: firstDate,
          extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        },
      ],
    });
    const products = await store.repository.getProductsToExtract({
      limit: 10,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    expect(products).toEqual([]);
  });

  it("sélectionne une ancienne version", async () => {
    const product = createProduct("1", "motor", "2207 1750KV brushless motor");
    const store = createInMemoryProductSpecExtractionRepository({
      products: [product],
      extractions: [
        {
          providerProductId: product.id,
          result: extract("motor", product.title),
          extractedAt: firstDate,
          extractorVersion: "spec-rules-v0",
        },
      ],
    });
    const products = await store.repository.getProductsToExtract({
      limit: 10,
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    expect(products.map((item) => item.id)).toEqual(["1"]);
  });
});

describe("product spec extraction FC ESC stack", () => {
  const canonicalDraft = {
    draftSourceVersion: "fc-esc-stack-draft-v1" as const,
    bundleType: "fc-esc-stack" as const,
    integrationMode: "two-board-stack" as const,
    brand: "SpeedyBee",
    model: "F7 V3 Stack",
    slug: "speedybee-f7-v3-stack",
    description: "Stack complète FC et ESC",
    imageUrl: "https://example.invalid/stack.jpg",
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

  it("copies a complete explicit canonical draft", () => {
    const result = extractProductSpecs({
      category: "fc-esc-stack",
      title: "title is not used as a draft source",
      rawPayload: {
        byfpv_structured_product: {
          category: "fc-esc-stack",
          draft: canonicalDraft,
        },
      },
    });

    expect(result).toEqual({
      category: "fc-esc-stack",
      specs: canonicalDraft,
    });
    expect(result.specs).not.toBe(canonicalDraft);
  });

  it("returns an empty extraction for an incomplete structured draft", () => {
    const result = extractProductSpecs({
      category: "fc-esc-stack",
      title: "F722 FC 60A ESC stack",
      rawPayload: {
        byfpv_structured_product: {
          category: "fc-esc-stack",
          draft: { ...canonicalDraft, totalWeightGrams: null },
        },
      },
    });

    expect(result).toEqual({ category: "fc-esc-stack", specs: {} });
  });

  it("never derives a canonical draft from title keywords", () => {
    expect(
      extractProductSpecs({
        category: "fc-esc-stack",
        title: "SpeedyBee F7 V3 60A 4in1 FC ESC stack",
        rawPayload: {},
      }),
    ).toEqual({ category: "fc-esc-stack", specs: {} });
  });
});
