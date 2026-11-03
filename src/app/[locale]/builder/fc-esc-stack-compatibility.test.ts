import { describe, expect, it } from "vitest";
import builderGoldenPathComponents from "../../../../scripts/fixtures/builder-golden-path-components.json";
import { getBuilderResult } from "../../../features/builder/builder-result";
import type { CatalogFcEscStack } from "../../../features/catalog/get-fc-esc-stacks";
import { parseBuzzerSpecifications } from "../../../features/catalog/buzzer-specifications";
import { parseFpvCameraSpecifications } from "../../../features/catalog/fpv-camera-specifications";
import { parseGpsModuleSpecifications } from "../../../features/catalog/gps-module-specifications";
import { parseRadioReceiverSpecifications } from "../../../features/catalog/radio-receiver-specifications";
import { parseVideoAntennaSpecifications } from "../../../features/catalog/video-antenna-specifications";
import { parseVideoTransmitterSpecifications } from "../../../features/catalog/video-transmitter-specifications";
import {
  getBuilderConfigurationCompleteness,
  isBuilderElectronicsGroupComplete,
} from "./builder-battery-selection";
import {
  applyBuilderSelectionChange,
  getSelectionPageState,
} from "./builder-selection-adapters";
import { sanitizeBuilderSelectionIds } from "./builder-selection-sanitizer";
import { selectFcEscStack } from "./builder-fc-esc-stack-selection";
import {
  createBuilderCatalogsFixture,
  createBuilderSelectionFixture,
} from "./builder-test-fixtures";
import { evaluateFcEscStackCompatibility } from "./fc-esc-stack-compatibility";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const frame = {
  id: "frame-apex",
  brand: "ByFPV Test Lab",
  model: "Apex EVO 5",
  slug: "byfpv-test-lab-apex-evo-5",
  description: null,
  imageUrl: null,
  priceCents: 3990,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16"],
    stack_mount_patterns_mm: ["30.5x30.5"],
    camera_widths_mm: [19],
    frame_weight_grams: 120,
    frame_format: "Freestyle",
    digital_vtx_mount_patterns_mm: null,
  },
};

const propeller = {
  id: "propeller-5x43",
  brand: "ByFPV Test Lab",
  model: "5x4.3x3",
  slug: "byfpv-test-lab-5x4-3x3",
  description: null,
  imageUrl: null,
  priceCents: 390,
  specifications: {
    diameter_inches: 5,
    pitch_inches: 4.3,
    blade_count: 3,
    shaft_hole_mm: 5,
    hub_thickness_mm: 6,
    material: "polycarbonate",
    mount_type: "standard-shaft",
    propeller_weight_grams: 4,
  },
};

const motor = {
  id: "motor-2207",
  brand: "ByFPV Test Lab",
  model: "2207 1950KV",
  slug: "byfpv-test-lab-2207-1950kv",
  description: null,
  imageUrl: null,
  priceCents: 1790,
  specifications: {
    stator_width_mm: 22,
    stator_height_mm: 7,
    kv: 1950,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 31,
    min_battery_cells: 3,
    max_battery_cells: 6,
  },
};

const battery = {
  id: "battery-6s",
  brand: "ByFPV Test Lab",
  model: "6S 1300mAh",
  slug: "byfpv-test-lab-6s-1300mah",
  description: null,
  imageUrl: null,
  priceCents: 2990,
  specifications: {
    chemistry: "LiPo",
    cell_count: 6,
    capacity_mah: 1300,
    continuous_discharge_c: 100,
    burst_discharge_c: 150,
    connector_type: "XT60",
    battery_weight_grams: 220,
  },
};

const stack: CatalogFcEscStack = {
  id: "10000000-0000-4000-8000-000000000001",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: null,
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 25,
  priceCents: 9490,
  market: "FR",
  catalogStatus: "active",
  flightControllerSpecifications: {
    controller_type: "Standalone FC",
    mcu: "F7",
    gyro: "ICM42688P",
    uart_count: 5,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 8,
  },
  escSpecifications: {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 55,
    burst_current_amps: 65,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 17,
  },
};

function fixtureComponent(
  fixture: (typeof builderGoldenPathComponents)[number],
) {
  return {
    id: fixture.publicComponentId,
    brand: "ByFPV Test Lab",
    model: fixture.model,
    slug: fixture.slug,
    description: null,
    imageUrl: null,
    priceCents: fixture.priceCents,
  };
}

const [
  radioReceiverFixture,
  videoTransmitterFixture,
  gpsModuleFixture,
  buzzerFixture,
  fpvCameraFixture,
  videoAntennaFixture,
] = builderGoldenPathComponents;

const radioReceiver = {
  ...fixtureComponent(radioReceiverFixture),
  specifications: parseRadioReceiverSpecifications(
    radioReceiverFixture.specifications,
  ),
};
const videoTransmitter = {
  ...fixtureComponent(videoTransmitterFixture),
  specifications: parseVideoTransmitterSpecifications(
    videoTransmitterFixture.specifications,
  ),
};
const gpsModule = {
  ...fixtureComponent(gpsModuleFixture),
  specifications: parseGpsModuleSpecifications(
    gpsModuleFixture.specifications,
  ),
};
const buzzer = {
  ...fixtureComponent(buzzerFixture),
  specifications: parseBuzzerSpecifications(buzzerFixture.specifications),
};
const fpvCamera = {
  ...fixtureComponent(fpvCameraFixture),
  specifications: parseFpvCameraSpecifications(
    fpvCameraFixture.specifications,
  ),
};
const videoAntenna = {
  ...fixtureComponent(videoAntennaFixture),
  specifications: parseVideoAntennaSpecifications(
    videoAntennaFixture.specifications,
  ),
};

const catalogs = createBuilderCatalogsFixture({
  frames: [frame],
  propellers: [propeller],
  motors: [motor],
  batteries: [battery],
  fcEscStacks: [stack],
  radioReceivers: [radioReceiver],
  videoTransmitters: [videoTransmitter],
  gpsModules: [gpsModule],
  buzzers: [buzzer],
  fpvCameras: [fpvCamera],
  videoAntennas: [videoAntenna],
});

describe("golden path Builder avec stack FC + ESC", () => {
  it("reste compatible de la frame au résultat avec une seule ligne de stack", () => {
    let selection = createBuilderSelectionFixture();

    for (const [slug, id] of [
      ["frame", frame.id],
      ["propeller", propeller.id],
      ["motor", motor.id],
      ["battery", battery.id],
    ] as const) {
      const page = getSelectionPageState({ slug, selection, catalogs, t: testFrenchCompatTranslator });
      expect(page.message).toBeNull();
      expect(page.options.find((option) => option.component.id === id)?.isCompatible)
        .toBe(true);
      selection = applyBuilderSelectionChange(selection, slug, id);
    }

    expect(
      evaluateFcEscStackCompatibility({ stack, selection, catalogs, t: testFrenchCompatTranslator }).status,
    ).toBe("compatible");

    selection = selectFcEscStack(selection, stack.id);
    expect(sanitizeBuilderSelectionIds(selection, catalogs)).toEqual(selection);

    for (const [slug, component] of [
      ["radio-receiver", radioReceiver],
      ["video-transmitter", videoTransmitter],
      ["gps-module", gpsModule],
      ["buzzer", buzzer],
      ["fpv-camera", fpvCamera],
      ["video-antenna", videoAntenna],
    ] as const) {
      const previousSelection = selection;
      const page = getSelectionPageState({ slug, selection, catalogs, t: testFrenchCompatTranslator });
      const option = page.options.find(
        (candidate) => candidate.component.id === component.id,
      );

      expect(page.isDisabled).toBe(false);
      expect(option?.isCompatible).toBe(true);
      selection = applyBuilderSelectionChange(selection, slug, component.id);
      for (const [key, id] of Object.entries(previousSelection)) {
        if (id !== "") {
          expect(selection[key as keyof typeof selection]).toBe(id);
        }
      }
      expect(sanitizeBuilderSelectionIds(selection, catalogs)).toEqual(
        selection,
      );
    }

    expect(isBuilderElectronicsGroupComplete(selection)).toBe(true);

    const completeness = getBuilderConfigurationCompleteness({
      fcEscStackId: selection.fcEscStackId,
      selectedFrame: frame,
      selectedPropeller: propeller,
      selectedMotor: motor,
      selectedBattery: battery,
      selectedEsc: null,
      selectedFlightController: null,
      selectedRadioReceiver: radioReceiver,
      selectedVideoTransmitter: videoTransmitter,
      selectedGpsModule: gpsModule,
      selectedBuzzer: buzzer,
      selectedFpvCamera: fpvCamera,
      selectedVideoAntenna: videoAntenna,
    });
    expect(completeness).toEqual({
      isComplete: true,
      missingCompatibleComponents: [],
    });

    const result = getBuilderResult(selection, catalogs, testFrenchCompatTranslator);
    expect(result.status).toBe("compatible");
    expect(result.missingComponents).toEqual([]);
    const stackLines = result.lines.filter(
      (line) => line.slug === "fc-esc-stack",
    );
    expect(stackLines).toHaveLength(1);
    expect(stackLines[0]).toMatchObject({
      unitPriceCents: 9490,
      unitWeightGrams: 25,
      quantity: 1,
    });
    expect(result.lines.some((line) => line.slug === "esc")).toBe(false);
    expect(
      result.lines.some((line) => line.slug === "flight-controller"),
    ).toBe(false);
    expect(result.lines.map((line) => line.slug)).toEqual([
      "fc-esc-stack",
      "frame",
      "propeller",
      "motor",
      "battery",
      "radio-receiver",
      "video-transmitter",
      "gps-module",
      "buzzer",
      "fpv-camera",
      "video-antenna",
    ]);
    const expectedTotalCents =
      frame.priceCents +
      propeller.priceCents * 4 +
      motor.priceCents * 4 +
      battery.priceCents +
      stack.priceCents! +
      radioReceiver.priceCents +
      videoTransmitter.priceCents +
      gpsModule.priceCents +
      buzzer.priceCents +
      fpvCamera.priceCents +
      videoAntenna.priceCents;

    expect(expectedTotalCents).toBe(39_430);
    expect(result.price).toEqual({
      totalCents: expectedTotalCents,
      exactSubtotalCents: 0,
      listingSubtotalCents: expectedTotalCents,
      knownSubtotalCents: expectedTotalCents,
      isExact: false,
      unavailableCategories: [],
    });
  });

  it("distingue une stack incompatible et une vérification incomplète", () => {
    expect(
      evaluateFcEscStackCompatibility({
        stack,
        selection: createBuilderSelectionFixture(),
        catalogs,
      t: testFrenchCompatTranslator,
      }).status,
    ).toBe("indeterminate");

    const invalidStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000002",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        max_battery_cells: 4,
      },
      escSpecifications: {
        ...stack.escSpecifications,
        min_battery_cells: 5,
      },
    };
    expect(
      evaluateFcEscStackCompatibility({
        stack: invalidStack,
        selection: createBuilderSelectionFixture({
          frameId: frame.id,
          motorId: motor.id,
          batteryId: battery.id,
        }),
        catalogs,
      t: testFrenchCompatTranslator,
      }).status,
    ).toBe("incompatible");
  });

  it("ignore une différence de casse/espacement sur le motif de montage FC/ESC/bundle", () => {
    const differentlyCasedStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000003",
      mountPatternMm: "30.5X30.5",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        mount_pattern_mm: "30.5 x 30.5",
      },
      escSpecifications: {
        ...stack.escSpecifications,
        mount_pattern_mm: "30.5x30.5",
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: differentlyCasedStack,
      selection: createBuilderSelectionFixture({
        frameId: frame.id,
        motorId: motor.id,
        batteryId: battery.id,
      }),
      catalogs,
    t: testFrenchCompatTranslator,
    });

    expect(result.status).not.toBe("incompatible");
    expect(result.messages).not.toContain(
      "Les montages FC, ESC et bundle ne sont pas cohérents.",
    );
  });

  it("ignore une différence de casse entre le motif de la stack et celui de la frame", () => {
    const upperCaseFrame = {
      ...frame,
      id: "frame-apex-upper",
      specifications: {
        ...frame.specifications,
        stack_mount_patterns_mm: ["30.5X30.5"],
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack,
      selection: createBuilderSelectionFixture({
        frameId: upperCaseFrame.id,
        motorId: motor.id,
        batteryId: battery.id,
      }),
      catalogs: createBuilderCatalogsFixture({
        ...catalogs,
        frames: [upperCaseFrame],
      }),
    t: testFrenchCompatTranslator,
    });

    expect(result.messages).not.toContain(
      `La frame ne prend pas en charge le montage ${stack.mountPatternMm} de la stack.`,
    );
  });

  it("accepte une stack notée 30x30 sur une frame notée 30.5x30.5 (même standard, notations équivalentes)", () => {
    // Reproduction du signalement utilisateur : Diatone Mamba MK4 F722 APP
    // 55A (mountPatternMm "30x30" dans notre catalogue) était refusé par
    // toute frame notée "30.5x30.5" (ex. GEPRC Mark5 O4 Pro Wide X), alors
    // qu'il s'agit du même espacement de vis, seule la convention d'arrondi
    // du fabricant diffère.
    const roundedStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000004",
      mountPatternMm: "30x30",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        mount_pattern_mm: "30x30",
      },
      escSpecifications: {
        ...stack.escSpecifications,
        mount_pattern_mm: "30x30",
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: roundedStack,
      selection: createBuilderSelectionFixture({
        frameId: frame.id,
        motorId: motor.id,
        batteryId: battery.id,
      }),
      catalogs,
    t: testFrenchCompatTranslator,
    });

    expect(result.status).not.toBe("incompatible");
    expect(result.messages).not.toContain(
      "La frame ne prend pas en charge le montage 30x30 de la stack.",
    );
  });

  it("accepte une frame notée 20.5x20.5 pour une stack notée 20x20", () => {
    const miniStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000005",
      mountPatternMm: "20x20",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        mount_pattern_mm: "20x20",
      },
      escSpecifications: {
        ...stack.escSpecifications,
        mount_pattern_mm: "20x20",
      },
    };
    const miniFrame = {
      ...frame,
      id: "frame-mini-stack",
      specifications: {
        ...frame.specifications,
        stack_mount_patterns_mm: ["20.5x20.5"],
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: miniStack,
      selection: createBuilderSelectionFixture({
        frameId: miniFrame.id,
        motorId: motor.id,
        batteryId: battery.id,
      }),
      catalogs: createBuilderCatalogsFixture({
        ...catalogs,
        frames: [miniFrame],
      }),
    t: testFrenchCompatTranslator,
    });

    expect(result.status).not.toBe("incompatible");
  });

  it("continue de refuser une stack dont le montage est réellement différent de celui de la frame", () => {
    const result = evaluateFcEscStackCompatibility({
      stack,
      selection: createBuilderSelectionFixture({
        frameId: frame.id,
        motorId: motor.id,
        batteryId: battery.id,
      }),
      catalogs: createBuilderCatalogsFixture({
        ...catalogs,
        frames: [
          {
            ...frame,
            specifications: {
              ...frame.specifications,
              stack_mount_patterns_mm: ["20x20"],
            },
          },
        ],
      }),
      t: testFrenchCompatTranslator,
    });

    expect(result.status).toBe("incompatible");
    expect(result.messages).toContain(
      `La frame ne prend pas en charge le montage ${stack.mountPatternMm} de la stack.`,
    );
  });

  it("ne signale qu'une seule fois l'insuffisance de sorties moteur (pas de message dupliqué)", () => {
    // Reproduit le bug confirmé dans l'audit du moteur de compatibilité :
    // la même condition (esc/fc.motor_output_count < 4) était vérifiée deux
    // fois — une fois inconditionnellement, une fois une deuxième fois dès
    // qu'un moteur était sélectionné — poussant deux messages différents
    // mais sémantiquement identiques.
    const insufficientOutputsStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000006",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        motor_output_count: 2,
      },
      escSpecifications: {
        ...stack.escSpecifications,
        motor_output_count: 2,
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: insufficientOutputsStack,
      selection: createBuilderSelectionFixture({
        frameId: frame.id,
        motorId: motor.id,
        batteryId: battery.id,
      }),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.status).toBe("incompatible");
    const insufficientOutputsMessages = result.messages.filter((message) =>
      message.includes("sorties moteur"),
    );
    expect(insufficientOutputsMessages).toHaveLength(1);
  });
});

describe("evaluateFcEscStackCompatibility délègue aux règles canoniques", () => {
  const baseSelection = createBuilderSelectionFixture({
    frameId: frame.id,
    motorId: motor.id,
    batteryId: battery.id,
  });

  it("FC=3 et ESC=3 sorties : compatibles relativement (canonique), mais toujours refusés par le seuil quad fixe — un seul message", () => {
    // Ni la comparaison relative FC/ESC (checkEscFlightControllerCompatibility,
    // 3 >= 3) ni la règle canonique ne signalent de problème : seule la
    // règle "quad minimum" propre à ce Builder doit se déclencher, et une
    // seule fois.
    const threeOutputsStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000007",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        motor_output_count: 3,
      },
      escSpecifications: {
        ...stack.escSpecifications,
        motor_output_count: 3,
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: threeOutputsStack,
      selection: baseSelection,
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.status).toBe("incompatible");
    const outputsMessages = result.messages.filter((message) =>
      message.includes("sortie"),
    );
    expect(outputsMessages).toHaveLength(1);
    expect(outputsMessages[0]).toContain(
      "Une stack quad doit disposer d’au moins quatre sorties moteur côté FC et ESC.",
    );
  });

  it("FC=3 pour ESC=4 : la règle canonique détecte l'insuffisance relative — un seul message (canonique), pas de doublon avec le seuil quad", () => {
    const insufficientForEscStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000008",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        motor_output_count: 3,
      },
      escSpecifications: {
        ...stack.escSpecifications,
        motor_output_count: 4,
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: insufficientForEscStack,
      selection: baseSelection,
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.status).toBe("incompatible");
    const outputsMessages = result.messages.filter((message) =>
      message.includes("sortie"),
    );
    expect(outputsMessages).toHaveLength(1);
    // Message canonique précis (cite les valeurs), pas le message générique
    // "quad" — voir esc-flight-controller-compatibility.ts.
    expect(outputsMessages[0]).toContain("3 sortie");
    expect(outputsMessages[0]).toContain("4 sortie");
  });

  it("FC=4 et ESC=6 : détecte désormais une vraie insuffisance relative auparavant invisible (les deux étaient ≥4, donc jamais signalée par l'ancien seuil fixe)", () => {
    // Divergence de comportement assumée par ce refactor : l'ancien code
    // ad-hoc ne comparait jamais le FC et l'ESC entre eux, seulement chacun
    // contre le seuil fixe 4 — un FC à 4 sorties pour un ESC qui en demande
    // 6 passait donc à tort pour "compatible". La règle canonique
    // (checkEscFlightControllerCompatibility) compare bien le FC à la
    // demande réelle de l'ESC et corrige ce faux compatible.
    const fcTooSmallForEscStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000009",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        motor_output_count: 4,
      },
      escSpecifications: {
        ...stack.escSpecifications,
        motor_output_count: 6,
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: fcTooSmallForEscStack,
      selection: baseSelection,
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.status).toBe("incompatible");
  });

  it("motif de montage FC/ESC réellement différent : message canonique précis au lieu du message générique bundle", () => {
    const mismatchedStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000010",
      escSpecifications: {
        ...stack.escSpecifications,
        mount_pattern_mm: "20x20",
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: mismatchedStack,
      selection: baseSelection,
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.status).toBe("incompatible");
    expect(
      result.messages.some(
        (message) =>
          message.includes("20x20") && message.includes("30.5x30.5"),
      ),
    ).toBe(true);
  });

  it("batterie hors plage pour le FC ET l'ESC : un seul message combiné, identique à celui de la page Résultat (au lieu de deux messages séparés auparavant)", () => {
    const bothRangesInvalidStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000011",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        min_battery_cells: 7,
        max_battery_cells: 8,
      },
      escSpecifications: {
        ...stack.escSpecifications,
        min_battery_cells: 7,
        max_battery_cells: 8,
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: bothRangesInvalidStack,
      selection: baseSelection,
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.status).toBe("incompatible");
    const batteryRangeMessages = result.messages.filter((message) =>
      message.includes("hors plage"),
    );
    expect(batteryRangeMessages).toHaveLength(1);
    expect(batteryRangeMessages[0]).toContain("le FC");
    expect(batteryRangeMessages[0]).toContain("l’ESC");
  });

  it("plage de cellules manquante sur la stack (missing-data) : traité comme prérequis non vérifiable, jamais comme une incompatibilité ferme", () => {
    // Type-only cast : min/max_battery_cells sont requis aujourd'hui dans
    // FlightControllerSpecifications, mais checkBatteryFcEscStackCompatibility
    // tolère quand même null (voir la Priorité 5 dans compatibility-verdict.ts) —
    // ce test vérifie que evaluateFcEscStackCompatibility respecte bien ce
    // verdict "missing-data" plutôt que de le traiter via le simple booléen
    // `.compatible` (qui vaut aussi false sur missing-data et aurait
    // auparavant fait basculer le statut à "incompatible" à tort).
    const missingBatteryRangeStack: CatalogFcEscStack = {
      ...stack,
      id: "10000000-0000-4000-8000-000000000012",
      flightControllerSpecifications: {
        ...stack.flightControllerSpecifications,
        min_battery_cells: null as unknown as number,
      },
    };

    const result = evaluateFcEscStackCompatibility({
      stack: missingBatteryRangeStack,
      selection: baseSelection,
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.status).toBe("indeterminate");
  });

  it("prise batterie : un pigtail XT60 à remplacer ne bloque pas la stack mais l'avertit (comme la page Résultat), une prise de montage inconnu la bloque", () => {
    const xt30Catalogs = {
      ...catalogs,
      batteries: [{ ...battery, specifications: { ...battery.specifications, connector_type: "XT30" } }],
    };
    const pigtailStack: CatalogFcEscStack = {
      ...stack,
      escSpecifications: { ...stack.escSpecifications, power_connector_mounting: "pigtail" },
    };

    const pigtail = evaluateFcEscStackCompatibility({
      stack: pigtailStack,
      selection: baseSelection,
      catalogs: xt30Catalogs,
      t: testFrenchCompatTranslator,
    });
    const unknown = evaluateFcEscStackCompatibility({
      stack,
      selection: baseSelection,
      catalogs: xt30Catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(pigtail.status).toBe("warning");
    expect(pigtail.messages).toHaveLength(1);
    expect(pigtail.messages[0]).toMatch(/XT30/);
    expect(unknown.status).toBe("incompatible");
    expect(unknown.messages.join(" ")).toContain("ne se branche pas sur la prise XT60");
  });
});

