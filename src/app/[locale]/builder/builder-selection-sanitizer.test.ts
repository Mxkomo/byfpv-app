import { describe, expect, it } from "vitest";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { createBuilderSelectionFixture, createBuilderCatalogsFixture } from "./builder-test-fixtures";
import {
  sanitizeBuilderSelectionIds,
  sanitizeHistoricalBuilderSelectionIds,
} from "./builder-selection-sanitizer";

const frame = {
  id: "frame-valid",
  brand: "ByFPV Test",
  model: "Frame",
  slug: "frame-valid",
  description: null,
  imageUrl: null,
  priceCents: null,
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
  id: "prop-valid", brand: "ByFPV Test", model: "Prop", slug: "prop-valid",
  description: null, imageUrl: null, priceCents: null,
  specifications: {
    diameter_inches: 5, pitch_inches: 4.3, blade_count: 3, shaft_hole_mm: 5,
    hub_thickness_mm: 6, material: "polycarbonate", mount_type: "standard-shaft",
    propeller_weight_grams: 4,
  },
};
const motor = {
  id: "motor-valid", brand: "ByFPV Test", model: "Motor", slug: "motor-valid",
  description: null, imageUrl: null, priceCents: null,
  specifications: {
    stator_width_mm: 22, stator_height_mm: 7, kv: 1950, mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft", shaft_diameter_mm: 5,
    motor_weight_grams: 31, min_battery_cells: 2, max_battery_cells: 6,
  },
};
const batteryOutsideStackRange = {
  id: "battery-2s", brand: "ByFPV Test", model: "Battery", slug: "battery-2s",
  description: null, imageUrl: null, priceCents: null,
  specifications: {
    chemistry: "LiPo", cell_count: 2, capacity_mah: 1300,
    continuous_discharge_c: 100, burst_discharge_c: 150, connector_type: "XT60",
    battery_weight_grams: 120,
  },
};

const activeStack = { id: "stack-active" } as BuilderCatalogs["fcEscStacks"][number];
const withdrawnStack = { id: "stack-withdrawn" } as BuilderCatalogs["fcEscStacks"][number];
const stackWithSnapshots = {
  ...activeStack,
  mountPatternMm: "30.5x30.5",
  flightControllerSpecifications: {
    controller_type: "Standalone FC",
    mcu: "F7",
    gyro: "ICM42688P",
    uart_count: 2,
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
    esc_weight_grams: 16,
  },
} as BuilderCatalogs["fcEscStacks"][number];
const compatibleReceiver = {
  id: "receiver-compatible",
  brand: "ByFPV Test",
  model: "Receiver compatible",
  slug: "receiver-compatible",
  description: null,
  imageUrl: null,
  priceCents: null,
  specifications: {
    receiver_type: "Serial receiver", radio_protocol: "ELRS", frequency_band: "2.4 GHz",
    fc_connection: "UART", uart_count_required: 1, telemetry_supported: true,
    diversity_type: "Single", antenna_count: 1, min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5, failsafe_supported: true, receiver_weight_grams: 1,
  },
} as BuilderCatalogs["radioReceivers"][number];
const incompatibleReceiver = {
  ...compatibleReceiver,
  id: "receiver-incompatible",
  specifications: { ...compatibleReceiver.specifications, uart_count_required: 3 },
} as BuilderCatalogs["radioReceivers"][number];

function catalogsWith({
  fcEscStacks = [],
  historicalFcEscStacks = [],
  radioReceivers = [],
  propellers = [],
  motors = [],
  batteries = [],
}: Partial<Pick<BuilderCatalogs,
  "fcEscStacks" | "historicalFcEscStacks" | "radioReceivers" |
  "propellers" | "motors" | "batteries"
>> = {}) {
  return createBuilderCatalogsFixture({
    frames: [frame],
    propellers,
    motors,
    batteries,
    fcEscStacks,
    historicalFcEscStacks,
    radioReceivers,
  });
}

describe("sanitizer de sélection builder V2", () => {
  it("assainit les identifiants synthétiques injectés dans une sélection V2 sans les convertir", () => {
    const selection = createBuilderSelectionFixture({
      escId: "bundle:11111111-1111-4111-8111-111111111111:esc",
      flightControllerId:
        "bundle:11111111-1111-4111-8111-111111111111:flight-controller",
    });

    expect(sanitizeBuilderSelectionIds(selection, createBuilderCatalogsFixture())).toEqual(
      createBuilderSelectionFixture(),
    );
  });

  it("conserve une stack active tout en supprimant une frame inconnue", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      createBuilderSelectionFixture({ fcEscStackId: activeStack.id, frameId: "unknown" }),
      catalogsWith({ fcEscStacks: [activeStack] }),
    );

    expect(sanitized).toMatchObject({ fcEscStackId: activeStack.id, frameId: "" });
  });

  it("conserve les composants unitaires valides avec une stack active", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      createBuilderSelectionFixture({ fcEscStackId: activeStack.id, frameId: frame.id }),
      catalogsWith({ fcEscStacks: [activeStack] }),
    );

    expect(sanitized).toMatchObject({ fcEscStackId: activeStack.id, frameId: frame.id });
  });

  it("vide les slots ESC et FC injectés quand une stack active est conservée", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      createBuilderSelectionFixture({
        fcEscStackId: activeStack.id,
        escId: "esc-injected",
        flightControllerId: "fc-injected",
      }),
      catalogsWith({ fcEscStacks: [activeStack] }),
    );

    expect(sanitized).toMatchObject({ fcEscStackId: activeStack.id, escId: "", flightControllerId: "" });
  });

  it("supprime une stack inconnue tout en conservant les composants valides", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      createBuilderSelectionFixture({ fcEscStackId: "unknown-stack", frameId: frame.id }),
      catalogsWith(),
    );

    expect(sanitized).toMatchObject({ fcEscStackId: "", frameId: frame.id });
  });

  it("conserve une stack retirée historique tout en supprimant un composant inconnu", () => {
    const result = sanitizeHistoricalBuilderSelectionIds(
      createBuilderSelectionFixture({
        fcEscStackId: withdrawnStack.id,
        frameId: "unknown-frame",
      }),
      catalogsWith({ historicalFcEscStacks: [withdrawnStack] }),
    );

    expect(result.selection).toMatchObject({
      fcEscStackId: withdrawnStack.id,
      frameId: "",
    });
    expect(result.withdrawnStack?.bundleId).toBe(withdrawnStack.id);
  });

  it("conserve un receiver compatible avec le snapshot FC de la stack", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      createBuilderSelectionFixture({
        fcEscStackId: stackWithSnapshots.id,
        radioReceiverId: compatibleReceiver.id,
      }),
      catalogsWith({ fcEscStacks: [stackWithSnapshots], radioReceivers: [compatibleReceiver] }),
    );

    expect(sanitized.radioReceiverId).toBe(compatibleReceiver.id);
  });

  it("supprime un receiver incompatible avec le snapshot FC de la stack", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      createBuilderSelectionFixture({
        fcEscStackId: stackWithSnapshots.id,
        radioReceiverId: incompatibleReceiver.id,
      }),
      catalogsWith({ fcEscStacks: [stackWithSnapshots], radioReceivers: [incompatibleReceiver] }),
    );

    expect(sanitized.radioReceiverId).toBe("");
  });

  it("supprime une batterie compatible avec le moteur mais hors plage FC/ESC de la stack", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      createBuilderSelectionFixture({
        frameId: frame.id,
        propellerId: propeller.id,
        motorId: motor.id,
        batteryId: batteryOutsideStackRange.id,
        fcEscStackId: stackWithSnapshots.id,
      }),
      catalogsWith({
        fcEscStacks: [stackWithSnapshots],
        propellers: [propeller],
        motors: [motor],
        batteries: [batteryOutsideStackRange],
      }),
    );

    expect(sanitized).toMatchObject({
      fcEscStackId: "",
      batteryId: batteryOutsideStackRange.id,
    });
  });
});
