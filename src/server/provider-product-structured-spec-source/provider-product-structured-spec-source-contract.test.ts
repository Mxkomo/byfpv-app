import { describe, expect, it } from "vitest";
import {
  parseBatteryPublicationExtractionSpecifications,
} from "../battery-publication/postgres-battery-publication-mappers";
import {
  parseEscPublicationExtractionSpecifications,
} from "../esc-publication/postgres-esc-publication-mappers";
import {
  parseFlightControllerPublicationExtractionSpecifications,
} from "../flight-controller-publication/postgres-flight-controller-publication-mappers";
import {
  parseFramePublicationExtractionSpecifications,
} from "../frame-publication/postgres-frame-publication-mappers";
import {
  parseMotorPublicationExtractionSpecifications,
} from "../motor-publication/postgres-motor-publication-mappers";
import {
  parsePropellerPublicationExtractionSpecifications,
} from "../propeller-publication/postgres-propeller-publication-mappers";
import type {
  ProviderProductStructuredSpecSourceCategory,
  ProviderProductStructuredSpecSourceDraft,
} from "./provider-product-structured-spec-source-types";
import {
  structuredSourceToExtractionSpecs,
} from "./provider-product-structured-spec-source-adapters";

const EVIDENCE = "Valeur confirmée dans la source structurée privée ByFPV.";
const confirmed = <T>(value: T) => ({
  value,
  confidence: "high" as const,
  evidence: EVIDENCE,
});

const drafts = {
  battery: {
    chemistry: "LiPo",
    cell_count: 6,
    capacity_mah: 1300,
    continuous_discharge_c: 100,
    burst_discharge_c: 150,
    connector_type: "XT60",
    battery_weight_grams: 220,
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
  "flight-controller": {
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
    has_barometer: false,
    fc_weight_grams: 8,
  },
  frame: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x16"],
    stack_mount_patterns_mm: ["30.5x30.5", "20x20"],
    camera_widths_mm: [19, 20],
    frame_weight_grams: 120,
    frame_format: "freestyle",
  },
  motor: {
    stator_width_mm: 22,
    stator_height_mm: 7,
    kv: 1950,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "M5",
    shaft_diameter_mm: 5,
    motor_weight_grams: 31,
    min_battery_cells: 4,
    max_battery_cells: 6,
  },
  propeller: {
    diameter_inches: 5.1,
    pitch_inches: 4.66,
    blade_count: 3,
    shaft_hole_mm: 5,
    hub_thickness_mm: 6.2,
    material: "polycarbonate",
    mount_type: "M5",
    propeller_weight_grams: 4.3,
  },
} as const;

const expected = {
  battery: {
    chemistry: confirmed("lipo" as const),
    chemistryText: confirmed("LiPo"),
    cellCount: confirmed(6),
    capacityMah: confirmed(1300),
    continuousDischargeC: confirmed(100),
    burstDischargeC: confirmed(150),
    connectorType: confirmed("XT60"),
    batteryWeightGrams: confirmed(220),
  },
  esc: {
    architecture: confirmed("4in1" as const),
    escType: confirmed("4-in-1"),
    motorOutputCount: confirmed(4),
    continuousCurrentA: confirmed(50),
    burstCurrentA: confirmed(60),
    inputCellMin: confirmed(3),
    inputCellMax: confirmed(6),
    mountPatternMm: confirmed("30.5x30.5"),
    firmware: confirmed("AM32"),
    powerConnectorType: confirmed("XT60"),
    escWeightGrams: confirmed(15),
  },
  "flight-controller": {
    controllerType: confirmed("F7"),
    mcuText: confirmed("STM32F722"),
    gyroText: confirmed("ICM42688P"),
    uartCount: confirmed(6),
    motorOutputCount: confirmed(8),
    inputCellMin: confirmed(3),
    inputCellMax: confirmed(6),
    mountPatternMmText: confirmed("30.5x30.5"),
    firmware: confirmed("Betaflight"),
    hasOsd: confirmed(true),
    blackboxStorageMb: confirmed(16),
    hasBarometer: confirmed(false),
    fcWeightGrams: confirmed(8),
  },
  frame: {
    wheelbaseMm: confirmed(225),
    supportedPropSizeIn: confirmed(5),
    motorMountPatternsMm: confirmed(["16x16", "19x16"]),
    stackMountPatternsMm: confirmed(["30.5x30.5", "20x20"]),
    cameraWidthsMm: confirmed([19, 20]),
    frameWeightGrams: confirmed(120),
    frameFormat: confirmed("freestyle"),
  },
  motor: {
    statorDiameterMm: confirmed(22),
    statorHeightMm: confirmed(7),
    kv: confirmed(1950),
    mountPatternMm: confirmed("16x16"),
    propellerMountType: confirmed("M5"),
    shaftDiameterMm: confirmed(5),
    motorWeightGrams: confirmed(31),
    inputCellMin: confirmed(4),
    inputCellMax: confirmed(6),
  },
  propeller: {
    diameterIn: confirmed(5.1),
    pitchIn: confirmed(4.66),
    bladeCount: confirmed(3),
    shaftHoleMm: confirmed(5),
    hubThicknessMm: confirmed(6.2),
    material: confirmed("polycarbonate"),
    mountType: confirmed("M5"),
    propellerWeightGrams: confirmed(4.3),
  },
} as const;

const readers = {
  battery: parseBatteryPublicationExtractionSpecifications,
  esc: parseEscPublicationExtractionSpecifications,
  "flight-controller":
    parseFlightControllerPublicationExtractionSpecifications,
  frame: parseFramePublicationExtractionSpecifications,
  motor: parseMotorPublicationExtractionSpecifications,
  propeller: parsePropellerPublicationExtractionSpecifications,
} as const;

describe("structured source to historical extraction contracts", () => {
  it.each(
    Object.keys(drafts) as Array<keyof typeof drafts>,
  )("maps every %s field and remains readable by its strict PostgreSQL mapper", (category) => {
    const extraction = structuredSourceToExtractionSpecs(
      category,
      drafts[category] as ProviderProductStructuredSpecSourceDraft<
        typeof category
      >,
    );

    expect(extraction).toEqual(expected[category]);
    expect(readers[category](extraction)).toEqual(expected[category]);
  });

  it("keeps the FC ESC stack extraction contract complete and unchanged", () => {
    const draft = {
      draftSourceVersion: "fc-esc-stack-draft-v1",
      bundleType: "fc-esc-stack",
      integrationMode: "two-board-stack",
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
        flightController: drafts["flight-controller"],
        esc: drafts.esc,
      },
    } as const satisfies ProviderProductStructuredSpecSourceDraft<"fc-esc-stack">;

    expect(structuredSourceToExtractionSpecs("fc-esc-stack", draft)).toEqual(
      draft,
    );
  });

  it.each(
    Object.keys(readers) as ProviderProductStructuredSpecSourceCategory[],
  )("keeps the %s PostgreSQL extraction schema strict", (category) => {
    if (category === "fc-esc-stack") {
      return;
    }

    expect(() =>
      readers[category]({
        ...expected[category],
        unexpectedField: confirmed("forged"),
      }),
    ).toThrow();
  });
});
