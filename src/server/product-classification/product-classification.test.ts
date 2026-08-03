import { describe, expect, it } from "vitest";
import { anonymizedFpvProductClassificationFixtures } from "./__fixtures__/fpv-product-classification-fixtures";
import {
  classifyFpvProduct,
  collectProductClassificationTextFields,
  FPV_PRODUCT_CLASSIFIER_VERSION,
  normalizeProductClassificationText,
  type ProductClassificationResult,
} from "./fpv-product-classifier";
import { createInMemoryProductClassificationRepository } from "./in-memory-product-classification-repository";
import { runProductClassificationBatch } from "./product-classification";
import type { ProviderProductForClassification } from "./product-classification-types";

const firstDate = new Date("2026-07-14T12:00:00.000Z");

function createProduct(
  id: string,
  title: string | null,
  rawPayload: Record<string, unknown> = {},
  classificationVersion: string | null = null,
): ProviderProductForClassification {
  return {
    id,
    provider: "aliexpress",
    externalProductId: id,
    title,
    rawPayload,
    reviewStatus: "pending",
    classificationVersion,
  };
}

function classifyTitle(title: string | null) {
  return classifyFpvProduct({ title });
}

function expectCategory(title: string, category: ProductClassificationResult["category"]) {
  expect(classifyTitle(title).category).toBe(category);
}

describe("FPV product classification normalization and scoring", () => {
  it("normalise en minuscules", () => {
    expect(normalizeProductClassificationText("  FPV MOTOR  ")).toBe("fpv motor");
  });

  it("normalise les espaces", () => {
    expect(normalizeProductClassificationText("FPV   racing\tmotor")).toBe(
      "fpv racing motor",
    );
  });

  it("traite la ponctuation de manière déterministe", () => {
    expect(normalizeProductClassificationText("F722-FC/ESC (stack)!")).toBe(
      "f722 fc esc stack",
    );
  });

  it("conserve les chiffres utiles", () => {
    const normalized = normalizeProductClassificationText(
      "2207 6S 4in1 45A 5.8GHz ELRS 2.4G",
    );

    expect(normalized).toContain("2207");
    expect(normalized).toContain("6s");
    expect(normalized).toContain("4in1");
    expect(normalized).toContain("45a");
    expect(normalized).toContain("5.8ghz");
  });

  it("produit un score déterministe", () => {
    expect(classifyTitle("2207 brushless motor").score).toBe(
      classifyTitle("2207 brushless motor").score,
    );
  });

  it("ordonne les raisons de manière déterministe", () => {
    const first = classifyTitle("F722 FC flight controller").reasons;
    const second = classifyTitle("F722 FC flight controller").reasons;

    expect(first).toEqual(second);
    expect(first.map((reason) => reason.code)).toEqual(
      first.map((reason) => reason.code).sort((left, right) => {
        const leftReason = first.find((reason) => reason.code === left);
        const rightReason = first.find((reason) => reason.code === right);

        if (leftReason && rightReason && rightReason.weight !== leftReason.weight) {
          return rightReason.weight - leftReason.weight;
        }

        return left < right ? -1 : left > right ? 1 : 0;
      }),
    );
  });

  it("borne le score", () => {
    for (const title of [
      "frame frame kit freestyle frame racing frame toothpick frame 5 inch frame",
      "unknown product",
    ]) {
      const result = classifyTitle(title);

      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    }
  });

  it("retourne le même résultat pour la même entrée", () => {
    const input = {
      title: "5.8GHz RHCP FPV antenna",
      rawPayload: { first_level_category_name: "FPV Parts" },
    };

    expect(classifyFpvProduct(input)).toEqual(classifyFpvProduct(input));
  });
});

describe("FPV product classification categories", () => {
  it("classe une frame", () => {
    expectCategory("5 inch freestyle frame kit carbon arm", "frame");
  });

  it("classe un moteur", () => {
    expectCategory(anonymizedFpvProductClassificationFixtures.motor2207.title, "motor");
    expectCategory("AT3520 Brushless Motor for Heavy Lift FPV Drones 900KV", "motor");
  });

  it("classe une hélice", () => {
    expectCategory(
      anonymizedFpvProductClassificationFixtures.propellers5Inch.title,
      "propeller",
    );
  });

  it("classe une batterie", () => {
    expectCategory(anonymizedFpvProductClassificationFixtures.lipo6s.title, "battery");
  });

  it("classe un ESC", () => {
    expectCategory(anonymizedFpvProductClassificationFixtures.esc4in1.title, "esc");
  });

  it("classe un contrôleur de vol", () => {
    expectCategory(
      anonymizedFpvProductClassificationFixtures.flightControllerF722.title,
      "flight-controller",
    );
  });

  it("classe un récepteur radio", () => {
    expectCategory(
      anonymizedFpvProductClassificationFixtures.elrsReceiver.title,
      "radio-receiver",
    );
  });

  it("classe un émetteur vidéo", () => {
    expectCategory(
      anonymizedFpvProductClassificationFixtures.vtx58.title,
      "video-transmitter",
    );
  });

  it("classe une caméra FPV", () => {
    expectCategory(
      anonymizedFpvProductClassificationFixtures.fpvNanoCamera.title,
      "fpv-camera",
    );
  });

  it("classe une antenne vidéo", () => {
    expectCategory(
      anonymizedFpvProductClassificationFixtures.rhcpAntenna.title,
      "video-antenna",
    );
  });

  it("classe un module GPS", () => {
    expectCategory(anonymizedFpvProductClassificationFixtures.gpsM10.title, "gps-module");
  });

  it("classe un buzzer", () => {
    expectCategory(
      anonymizedFpvProductClassificationFixtures.selfPoweredBuzzer.title,
      "buzzer",
    );
  });
});

describe("FPV product classification bilingue (ordre des mots FR/EN)", () => {
  it("classe une caméra FPV en anglais et en français (ordre inversé)", () => {
    expectCategory("Runcam Nano 3 FPV camera analog 1200TVL", "fpv-camera");
    expectCategory(
      "Caméra FPV RunCam Split 4 enregistrement Nano HD pour drone",
      "fpv-camera",
    );
    expectCategory(
      "1/3 pièces CADDX Ratel 2 V2 FPV caméra Ratel2 objectif Micro caméra commutable pour Drone",
      "fpv-camera",
    );
  });

  it("classe une hélice en anglais et en français", () => {
    expectCategory("Gemfan 5 inch tri-blade propellers set", "propeller");
    expectCategory("Hélice 5 pouces tripale carbone pour drone FPV", "propeller");
  });

  it("classe une batterie en anglais et en français", () => {
    expectCategory("6S 1300mah lipo battery XT60", "battery");
    expectCategory(
      "Batterie LiPo 6S 1300mAh 120C XT60 pour drone de course FPV",
      "battery",
    );
  });

  it("classe un moteur en anglais et en français", () => {
    expectCategory("2207 brushless motor 1750KV", "motor");
    expectCategory("Moteur brushless 2207 1750KV pour drone FPV Freestyle", "motor");
  });

  it("classe un contrôleur de vol en anglais et en français", () => {
    expectCategory("F722 FC flight controller", "flight-controller");
    expectCategory(
      "Contrôleur de vol F722 avec OSD et blackbox pour drone FPV",
      "flight-controller",
    );
  });

  it("classe un récepteur radio en anglais et en français", () => {
    expectCategory("ELRS 2.4G radio receiver nano RX", "radio-receiver");
    expectCategory(
      "Récepteur radio ELRS 2.4G Nano RX pour drone de course FPV",
      "radio-receiver",
    );
  });

  it("classe un émetteur vidéo en anglais et en français", () => {
    expectCategory("5.8GHz 200mW video transmitter VTX", "video-transmitter");
    expectCategory(
      "Émetteur vidéo 5.8GHz 200mW VTX pour drone de course FPV",
      "video-transmitter",
    );
  });

  it("classe une antenne vidéo en anglais et en français", () => {
    expectCategory("5.8GHz RHCP FPV antenna", "video-antenna");
    expectCategory(
      "Antenne FPV 5.8GHz RHCP pour drone de course FPV",
      "video-antenna",
    );
  });
});

describe("FPV product classification ambiguities and conflicts", () => {
  it("ne classe pas le cas Nazgul frame avec moteurs comme moteur", () => {
    const result = classifyFpvProduct(
      anonymizedFpvProductClassificationFixtures.nazgulFrameWithMotors,
    );

    expect(result.category).toBe("unknown");
    expect(result.confidence).toBe("low");
    expectCategory("5 inch frame with 4 motors", "unknown");
    expectCategory("5 inch frame with 4PCS XING 2207 motors", "unknown");
    expectCategory("5 inch FPV frame compatible with 2207 motors", "frame");
    expectCategory("5 inch frame compatible with 4 motors", "frame");
  });

  it("classe un stack FC + ESC comme inconnu", () => {
    expectCategory("F722 FC + 60A 4in1 ESC stack", "unknown");
  });

  it("classe un bundle multi-composants comme inconnu", () => {
    expectCategory("FPV bundle combo motor esc propeller battery", "unknown");
  });

  it("classe un kit ambigu comme inconnu", () => {
    expectCategory("FPV starter kit with camera VTX receiver accessories", "unknown");
    expectCategory("5 inch frame kit with ESC and FC", "unknown");
    expectCategory("5 inch frame kit combo with 4in1 ESC", "unknown");
  });

  it("ignore une action camera comme caméra FPV", () => {
    expectCategory("4K action camera mount for FPV drone", "unknown");
  });

  it("ignore une antenne générique", () => {
    expectCategory("replacement antenna holder accessory", "unknown");
  });

  it("classe un signal faible comme inconnu", () => {
    expectCategory("carbon accessory replacement parts", "unknown");
    const lubricant = classifyTitle(
      "Micro Drone Motor Bearing Lubricant Oil Tiny Whoop RC FPV Quadcopter",
    );

    expect(lubricant.category).toBe("unknown");
    expect(lubricant.confidence).toBe("low");
  });

  it("classe plusieurs catégories proches comme inconnu", () => {
    expectCategory("ELRS receiver VTX video transmitter combo", "unknown");
  });
});

describe("FPV product classification allowed raw payload", () => {
  it("utilise product_title", () => {
    const result = classifyFpvProduct({
      title: null,
      rawPayload: { product_title: "M10 GPS module" },
    });

    expect(result.category).toBe("gps-module");
  });

  it("utilise first_level_category_name", () => {
    const result = classifyFpvProduct({
      title: null,
      rawPayload: { first_level_category_name: "FPV camera" },
    });

    expect(result.category).toBe("fpv-camera");
  });

  it("utilise second_level_category_name", () => {
    const result = classifyFpvProduct({
      title: null,
      rawPayload: { second_level_category_name: "LiPo battery" },
    });

    expect(result.category).toBe("battery");
  });

  it("ignore les champs non autorisés", () => {
    const input = {
      title: null,
      rawPayload: {
        description: "2207 brushless motor",
        tracking_id: "buzzer",
      },
    };

    expect(collectProductClassificationTextFields(input)).toEqual([]);
    expect(classifyFpvProduct(input).category).toBe("unknown");
  });
});

describe("FPV product classification orchestrator", () => {
  it("exécute un batch réussi", async () => {
    const store = createInMemoryProductClassificationRepository([
      createProduct("1", "2207 brushless motor"),
    ]);
    const summary = await runProductClassificationBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(summary).toMatchObject({
      processedCount: 1,
      classifiedCount: 1,
      unknownCount: 0,
    });
  });

  it("compte les unknown", async () => {
    const store = createInMemoryProductClassificationRepository([
      createProduct("1", "generic accessory"),
    ]);
    const summary = await runProductClassificationBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(summary.unknownCount).toBe(1);
  });

  it("compte les niveaux de confiance", async () => {
    const store = createInMemoryProductClassificationRepository([
      createProduct("1", "2207 brushless motor 1750kv"),
      createProduct("2", "replacement motor accessory 2207"),
      createProduct("3", "generic accessory"),
    ]);
    const summary = await runProductClassificationBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(summary.highConfidenceCount).toBeGreaterThanOrEqual(1);
    expect(summary.mediumConfidenceCount + summary.lowConfidenceCount).toBeGreaterThan(0);
  });

  it("ne retourne aucun raw payload dans le résumé", async () => {
    const store = createInMemoryProductClassificationRepository([
      createProduct("1", "5.8GHz VTX", { product_title: "secret raw title" }),
    ]);
    const summary = await runProductClassificationBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(JSON.stringify(summary)).not.toContain("rawPayload");
    expect(summary).not.toHaveProperty("products");
  });
});

describe("FPV product classification persistence and version", () => {
  it("sauvegarde la classification", async () => {
    const store = createInMemoryProductClassificationRepository([
      createProduct("1", "2207 brushless motor"),
    ]);

    await runProductClassificationBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(store.products[0]?.classification?.category).toBe("motor");
  });

  it("préserve review_status", async () => {
    const store = createInMemoryProductClassificationRepository([
      { ...createProduct("1", "2207 brushless motor"), reviewStatus: "approved" },
    ]);

    await runProductClassificationBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(store.products[0]?.reviewStatus).toBe("approved");
  });

  it("enregistre la version", async () => {
    const store = createInMemoryProductClassificationRepository([
      createProduct("1", "2207 brushless motor"),
    ]);

    await runProductClassificationBatch({
      repository: store.repository,
      limit: 10,
      clock: { now: () => firstDate },
    });

    expect(store.products[0]?.classificationVersion).toBe(
      FPV_PRODUCT_CLASSIFIER_VERSION,
    );
  });

  it("sélectionne une ancienne version pour reclassification", async () => {
    const store = createInMemoryProductClassificationRepository([
      createProduct("1", "2207 brushless motor", {}, "old-rules"),
      createProduct("2", "F722 flight controller", {}, FPV_PRODUCT_CLASSIFIER_VERSION),
    ]);
    const products = await store.repository.getUnclassifiedProducts({
      limit: 10,
      classifierVersion: FPV_PRODUCT_CLASSIFIER_VERSION,
    });

    expect(products.map((product) => product.id)).toEqual(["1"]);
  });
});

describe("FPV structured FC ESC stack classification", () => {
  it("classifies an explicitly structured FC ESC stack", () => {
    const result = classifyFpvProduct({
      title: "Generic product title",
      rawPayload: {
        byfpv_structured_product: {
          category: "fc-esc-stack",
          draft: { draftSourceVersion: "fc-esc-stack-draft-v1" },
        },
      },
    });

    expect(result).toEqual({
      category: "fc-esc-stack",
      confidence: "high",
      score: 100,
      reasons: [
        {
          code: "fc_esc_stack.structured_source",
          weight: 100,
          evidence: "byfpv_structured_product",
        },
      ],
    });
  });

  it("does not classify a title-only stack without structured evidence", () => {
    expectCategory("F722 FC + 60A 4in1 ESC stack", "unknown");
  });
});
