import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../../../../server/provider-product-component-publication-form";
import type {
  BatteryProviderProductPublicationDraft,
  DraftField,
  FrameProviderProductPublicationDraft,
  PropellerProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness";
import type {
  MotorProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness/motor-publication-draft";
import {
  createFramePublicationDraftPrefill,
  createFramePublicationParsedFormPrefill,
  createBatteryPublicationDraftPrefill,
  createBatteryPublicationParsedFormPrefill,
  createMotorPublicationDraftPrefill,
  createMotorPublicationParsedFormPrefill,
  createPropellerPublicationDraftPrefill,
  createPublicationSlugSuggestion,
  draftFieldInitialValue,
  draftFieldPrefillLabel,
  normalizePublicationSlugSuggestion,
  PUBLICATION_SLUG_HELP,
  resolveProviderProductPublicationFormPrefill,
} from "./provider-product-component-publication-prefill";

function confirmed<T>(value: T): DraftField<T> {
  return { status: "confirmed", source: "human", value };
}

function suggested<T>(value: T): DraftField<T> {
  return {
    status: "suggested",
    source: "extracted",
    value,
    confidence: "high",
    evidence: "Scan fournisseur",
    requiresHumanConfirmation: true,
    variantSensitive: false,
  };
}

function missing<T>(): DraftField<T> {
  return { status: "missing", source: "missing" };
}

const frameDraft = {
  providerProductId: "provider-frame",
  category: "frame",
  reviewedCategory: "frame",
  identity: {
    brand: confirmed("ByFPV"),
    model: suggested("Foudre 5"),
    slug: suggested("byfpv-foudre-5"),
    description: suggested<string | null>("Frame freestyle"),
    imageUrl: suggested<string | null>(null),
  },
  specifications: {
    wheelbase_mm: confirmed(225),
    max_prop_size_inches: suggested(5),
    motor_mount_patterns_mm: suggested(["16x16", "19x19"]),
    stack_mount_patterns_mm: suggested(["20x20", "30.5x30.5"]),
    camera_widths_mm: suggested([19, 20]),
    frame_weight_grams: missing<number>(),
    frame_format: suggested("freestyle-x"),
    digital_vtx_mount_patterns_mm: confirmed(null),
    duct_diameter_mm: confirmed(null),
    frame_class: confirmed(null),
  },
  price: { priceCents: null, source: "market-offer-not-global-price" },
  readiness: {
    status: "incomplete",
    missingFields: [],
    fieldsRequiringHumanConfirmation: [],
    lowConfidenceFields: [],
    variantSensitiveFields: [],
    blockingIssues: [],
    slugUniquenessCheckRequired: true,
  },
} satisfies FrameProviderProductPublicationDraft;

const propellerDraft = {
  providerProductId: "provider-propeller",
  reviewedCategory: "propeller",
  identity: {
    brand: suggested("HQProp"),
    model: suggested("Ethix S5"),
    slug: suggested("hqprop-ethix-s5"),
    description: suggested<string | null>("Hélice freestyle"),
    imageUrl: suggested<string | null>("https://example.test/prop.jpg"),
  },
  specifications: {
    diameter_inches: suggested(5),
    pitch_inches: suggested(3.1),
    blade_count: suggested(3),
    shaft_hole_mm: suggested(5),
    hub_thickness_mm: suggested(6.5),
    propeller_weight_grams: missing<number>(),
    material: suggested("polycarbonate"),
    mount_type: suggested("standard"),
  },
  price: { priceCents: null, source: "market-offer-not-global-price" },
  readiness: {
    status: "incomplete",
    missingFields: [],
    fieldsRequiringHumanConfirmation: [],
    lowConfidenceFields: [],
    variantSensitiveFields: [],
    blockingIssues: [],
    slugUniquenessCheckRequired: true,
  },
} satisfies PropellerProviderProductPublicationDraft;

const motorDraft = {
  providerProductId: "provider-motor",
  category: "motor",
  reviewedCategory: "motor",
  identity: {
    brand: confirmed("T-Motor"),
    model: suggested("F60 Pro V"),
    slug: suggested("t-motor-f60-pro-v"),
    description: suggested<string | null>("Moteur freestyle"),
    imageUrl: suggested<string | null>("https://example.test/motor.jpg"),
  },
  specifications: {
    stator_width_mm: suggested(22),
    stator_height_mm: suggested(7),
    kv: confirmed(1950),
    mount_pattern_mm: suggested("16x16"),
    propeller_mount_type: suggested("standard-shaft"),
    shaft_diameter_mm: suggested(5),
    motor_weight_grams: missing<number>(),
    min_battery_cells: suggested(4),
    max_battery_cells: suggested(6),
  },
  price: { priceCents: null, source: "market-offer-not-global-price" },
  readiness: {
    status: "incomplete",
    missingFields: [],
    fieldsRequiringHumanConfirmation: [],
    lowConfidenceFields: [],
    variantSensitiveFields: [],
    blockingIssues: [],
    slugUniquenessCheckRequired: true,
  },
} satisfies MotorProviderProductPublicationDraft;

const batteryDraft = {
  providerProductId: "provider-battery",
  category: "battery",
  reviewedCategory: "battery",
  identity: {
    brand: confirmed("Tattu"),
    model: suggested("R-Line 6S"),
    slug: missing<string>(),
    description: missing<string | null>(),
    imageUrl: suggested<string | null>("https://example.test/battery.jpg"),
  },
  specifications: {
    chemistry: suggested("LiPo"),
    cell_count: suggested(6),
    capacity_mah: suggested(1300),
    continuous_discharge_c: missing<number>(),
    burst_discharge_c: missing<number>(),
    connector_type: missing<string>(),
    battery_weight_grams: missing<number>(),
  },
  price: { priceCents: null, source: "market-offer-not-global-price" },
  readiness: {
    status: "incomplete",
    missingFields: [],
    fieldsRequiringHumanConfirmation: [],
    lowConfidenceFields: [],
    variantSensitiveFields: [],
    blockingIssues: [],
    slugUniquenessCheckRequired: true,
  },
} satisfies BatteryProviderProductPublicationDraft;

const framePreview = {
  category: "frame",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-frame",
      overrides: {
        brand: "Marque preview",
        specifications: {
          wheelbase_mm: 230,
          motor_mount_patterns_mm: ["18x18"],
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"frame">;

const motorPreview = {
  category: "motor",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-motor",
      overrides: {
        brand: "Marque preview",
        model: "Modèle preview",
        slug: "moteur-preview",
        specifications: {
          stator_width_mm: 23,
          kv: 1800,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"motor">;

const batteryPreview = {
  category: "battery",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-battery",
      overrides: {
        brand: "Tattu preview",
        model: "R-Line preview",
        slug: "tattu-preview",
        specifications: {
          chemistry: "LiHV",
          cell_count: 6,
          capacity_mah: 1400,
          continuous_discharge_c: 120,
          burst_discharge_c: 240,
          connector_type: "XT60",
          battery_weight_grams: 205.5,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"battery">;

describe("frame publication scan prefill", () => {
  it("uses a confirmed field value", () => {
    expect(draftFieldInitialValue(confirmed("Confirmé"))).toBe("Confirmé");
  });

  it("uses a suggested field value", () => {
    expect(draftFieldInitialValue(suggested("Suggéré"))).toBe("Suggéré");
  });

  it("keeps a missing field empty", () => {
    expect(draftFieldInitialValue(missing<string>())).toBe("");
  });

  it("converts a number without changing it", () => {
    expect(draftFieldInitialValue(suggested(225.5))).toBe("225.5");
  });

  it("prefills motor mount patterns in their exact order", () => {
    expect(
      createFramePublicationDraftPrefill(frameDraft).repeated
        .motor_mount_patterns_mm,
    ).toEqual(["16x16", "19x19"]);
  });

  it("prefills stack mount patterns in their exact order", () => {
    expect(
      createFramePublicationDraftPrefill(frameDraft).repeated
        .stack_mount_patterns_mm,
    ).toEqual(["20x20", "30.5x30.5"]);
  });

  it("prefills camera widths in their exact order", () => {
    expect(
      createFramePublicationDraftPrefill(frameDraft).repeated
        .camera_widths_mm,
    ).toEqual(["19", "20"]);
  });

  it("gives the current preview priority over scan values", () => {
    const scan = createFramePublicationDraftPrefill(frameDraft);
    const preview = createFramePublicationParsedFormPrefill(framePreview);

    expect(
      resolveProviderProductPublicationFormPrefill({
        currentPreview: preview,
        lastSuccessfulPreview: null,
        scanPrefill: scan,
      }),
    ).toBe(preview);
  });
});

describe("propeller publication scan prefill", () => {
  it("prefills the five common fields", () => {
    const values = createPropellerPublicationDraftPrefill(propellerDraft);

    expect([
      values.brand,
      values.model,
      values.slug,
      values.description,
      values.imageUrl,
    ]).toEqual([
      "HQProp",
      "Ethix S5",
      "hqprop-ethix-s5",
      "Hélice freestyle",
      "https://example.test/prop.jpg",
    ]);
  });

  it("prefills all eight propeller specifications", () => {
    const values = createPropellerPublicationDraftPrefill(propellerDraft);

    expect([
      values.diameter_inches,
      values.pitch_inches,
      values.blade_count,
      values.shaft_hole_mm,
      values.hub_thickness_mm,
      values.propeller_weight_grams,
      values.material,
      values.mount_type,
    ]).toEqual(["5", "3.1", "3", "5", "6.5", "", "polycarbonate", "standard"]);
  });

  it("keeps a suggested value available for the input", () => {
    expect(
      createPropellerPublicationDraftPrefill(propellerDraft).brand,
    ).toBe("HQProp");
  });

  it("labels suggested scan values as requiring verification", () => {
    expect(draftFieldPrefillLabel(propellerDraft.identity.brand)).toBe(
      "Prérempli par le scan — à vérifier",
    );
  });

  it("keeps a missing propeller value empty", () => {
    expect(
      createPropellerPublicationDraftPrefill(propellerDraft)
        .propeller_weight_grams,
    ).toBe("");
  });

  it("gives a current propeller preview priority", () => {
    const current = { brand: "Preview" };
    const scan = { brand: "Scan" };

    expect(
      resolveProviderProductPublicationFormPrefill({
        currentPreview: current,
        lastSuccessfulPreview: { brand: "Previous" },
        scanPrefill: scan,
      }),
    ).toBe(current);
  });

  it("keeps the last preview after an error", () => {
    const previous = { brand: "Previous" };

    expect(
      resolveProviderProductPublicationFormPrefill({
        currentPreview: null,
        lastSuccessfulPreview: previous,
        scanPrefill: { brand: "Scan" },
      }),
    ).toBe(previous);
  });

  it("preserves acknowledgement codes with remembered preview values", () => {
    const previous = {
      values: { brand: "Previous" },
      acknowledgedQualityWarningCodes: ["warning-code"],
    };

    expect(
      resolveProviderProductPublicationFormPrefill({
        currentPreview: null,
        lastSuccessfulPreview: previous,
        scanPrefill: {
          values: { brand: "Scan" },
          acknowledgedQualityWarningCodes: [],
        },
      }),
    ).toBe(previous);
  });
});

describe("motor publication scan prefill", () => {
  it("prefills all five common motor fields", () => {
    const values = createMotorPublicationDraftPrefill(motorDraft);

    expect([
      values.brand,
      values.model,
      values.slug,
      values.description,
      values.imageUrl,
    ]).toEqual([
      "T-Motor",
      "F60 Pro V",
      "t-motor-f60-pro-v",
      "Moteur freestyle",
      "https://example.test/motor.jpg",
    ]);
  });

  it("prefills all nine motor specifications", () => {
    const values = createMotorPublicationDraftPrefill(motorDraft);

    expect([
      values.stator_width_mm,
      values.stator_height_mm,
      values.kv,
      values.mount_pattern_mm,
      values.propeller_mount_type,
      values.shaft_diameter_mm,
      values.motor_weight_grams,
      values.min_battery_cells,
      values.max_battery_cells,
    ]).toEqual([
      "22",
      "7",
      "1950",
      "16x16",
      "standard-shaft",
      "5",
      "",
      "4",
      "6",
    ]);
  });

  it("prefills an exact confirmed motor value", () => {
    expect(createMotorPublicationDraftPrefill(motorDraft).kv).toBe("1950");
    expect(draftFieldPrefillLabel(motorDraft.specifications.kv)).toBe(
      "Valeur confirmée",
    );
  });

  it("prefills a suggested motor value for verification", () => {
    expect(
      createMotorPublicationDraftPrefill(motorDraft).stator_width_mm,
    ).toBe("22");
    expect(
      draftFieldPrefillLabel(motorDraft.specifications.stator_width_mm),
    ).toBe("Prérempli par le scan — à vérifier");
  });

  it("keeps a missing motor value empty", () => {
    expect(
      createMotorPublicationDraftPrefill(motorDraft).motor_weight_grams,
    ).toBe("");
  });

  it("gives the current motor preview priority over scan values", () => {
    const preview = createMotorPublicationParsedFormPrefill(motorPreview);

    expect(
      resolveProviderProductPublicationFormPrefill({
        currentPreview: preview,
        lastSuccessfulPreview: null,
        scanPrefill: createMotorPublicationDraftPrefill(motorDraft),
      }),
    ).toBe(preview);
  });

  it("keeps the motor draft slug before generated values", () => {
    expect(createMotorPublicationDraftPrefill(motorDraft).slug).toBe(
      "t-motor-f60-pro-v",
    );
  });

  it("generates a motor slug from brand and model when missing", () => {
    expect(
      createPublicationSlugSuggestion({
        slug: missing<string>(),
        brand: suggested("T-Motör"),
        model: suggested("F60  Pro V"),
      }),
    ).toBe("t-motor-f60-pro-v");
  });
});

describe("battery publication scan prefill", () => {
  it("prefills the identity and derives the slug with the shared helper", () => {
    expect(createBatteryPublicationDraftPrefill(batteryDraft)).toMatchObject({
      brand: "Tattu",
      model: "R-Line 6S",
      slug: "tattu-r-line-6s",
      description: "",
      imageUrl: "https://example.test/battery.jpg",
    });
  });

  it("prefills only the three extracted battery specifications", () => {
    expect(createBatteryPublicationDraftPrefill(batteryDraft)).toMatchObject({
      chemistry: "LiPo",
      cell_count: "6",
      capacity_mah: "1300",
      continuous_discharge_c: "",
      burst_discharge_c: "",
      connector_type: "",
      battery_weight_grams: "",
    });
  });

  it("gives the current battery preview priority over the scan", () => {
    const preview =
      createBatteryPublicationParsedFormPrefill(batteryPreview);

    expect(
      resolveProviderProductPublicationFormPrefill({
        currentPreview: preview,
        lastSuccessfulPreview: null,
        scanPrefill: createBatteryPublicationDraftPrefill(batteryDraft),
      }),
    ).toBe(preview);
    expect(preview.battery_weight_grams).toBe("205.5");
  });
});

describe("publication slug prefill", () => {
  it("prefills the draft slug", () => {
    expect(
      createPublicationSlugSuggestion(propellerDraft.identity),
    ).toBe("hqprop-ethix-s5");
  });

  it("keeps a confirmed slug before generated values", () => {
    expect(
      createPublicationSlugSuggestion({
        slug: confirmed("slug-confirme"),
        brand: suggested("Autre"),
        model: suggested("Valeur"),
      }),
    ).toBe("slug-confirme");
  });

  it("generates a missing slug from brand and model", () => {
    expect(
      createPublicationSlugSuggestion({
        slug: missing<string>(),
        brand: suggested("ByFPV"),
        model: suggested("Foudre 5"),
      }),
    ).toBe("byfpv-foudre-5");
  });

  it("removes accents from generated slugs", () => {
    expect(normalizePublicationSlugSuggestion("Hélice Élégante")).toBe(
      "helice-elegante",
    );
  });

  it("converts spaces to dashes", () => {
    expect(normalizePublicationSlugSuggestion("Frame cinq pouces")).toBe(
      "frame-cinq-pouces",
    );
  });

  it("normalizes repeated and edge dashes", () => {
    expect(normalizePublicationSlugSuggestion("--Frame---5--")).toBe(
      "frame-5",
    );
  });

  it("provides the exact visible slug help", () => {
    expect(PUBLICATION_SLUG_HELP).toBe(
      "Le slug est l’identifiant lisible utilisé dans l’adresse publique du composant. Il doit être unique.",
    );
  });

  it("keeps slug inputs editable in all generic forms", () => {
    const frameSource = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-frame-publication-form.tsx",
      "utf8",
    );
    const propellerSource = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-propeller-publication-form.tsx",
      "utf8",
    );
    const motorSource = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-motor-publication-form.tsx",
      "utf8",
    );

    expect(frameSource).toMatch(/name=\{field\.name\}[\s\S]*onChange=/);
    expect(propellerSource).toMatch(/name=\{name\}[\s\S]*onChange=/);
    expect(motorSource).toMatch(/name=\{name\}[\s\S]*onChange=/);
  });
});
