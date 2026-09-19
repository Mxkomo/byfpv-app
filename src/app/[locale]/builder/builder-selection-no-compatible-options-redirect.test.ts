import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import type { CatalogVideoAntenna } from "@/features/catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import { getSelectionPageState } from "./builder-selection-adapters";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const frame: CatalogFrame = {
  id: "frame-good",
  brand: "ByFPV Demo",
  model: "Frame",
  slug: "frame-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 3999,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16"],
    stack_mount_patterns_mm: ["20x20"],
    camera_widths_mm: [19],
    frame_weight_grams: 118,
    frame_format: "freestyle-x",
    digital_vtx_mount_patterns_mm: null,
  },
};

const propeller: CatalogPropeller = {
  id: "prop-good",
  brand: "ByFPV Demo",
  model: "Propeller",
  slug: "prop-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 299,
  specifications: {
    diameter_inches: 5,
    pitch_inches: 4.3,
    blade_count: 3,
    shaft_hole_mm: 5,
    hub_thickness_mm: 6.2,
    material: "polycarbonate",
    mount_type: "standard-shaft",
    propeller_weight_grams: 4.8,
  },
};

const motor: CatalogMotor = {
  id: "motor-good",
  brand: "ByFPV Demo",
  model: "Motor",
  slug: "motor-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 1599,
  specifications: {
    stator_width_mm: 22,
    stator_height_mm: 7,
    kv: 1950,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 33,
    min_battery_cells: 4,
    max_battery_cells: 6,
  },
};

const battery: CatalogBattery = {
  id: "battery-good",
  brand: "Tattu",
  model: "R-Line 4.0",
  slug: "battery-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 2799,
  specifications: {
    chemistry: "LiPo",
    cell_count: 4,
    capacity_mah: 1500,
    continuous_discharge_c: 100,
    burst_discharge_c: 200,
    connector_type: "XT60",
    battery_weight_grams: 185,
  },
};

const esc: CatalogEsc = {
  id: "esc-good",
  brand: "ByFPV Demo",
  model: "ESC",
  slug: "esc-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 4999,
  specifications: {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 45,
    burst_current_amps: 55,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 14,
  },
};

const incompatibleEsc: CatalogEsc = {
  ...esc,
  id: "esc-bad",
  model: "ESC incompatible",
  specifications: {
    ...esc.specifications,
    min_battery_cells: 5,
    max_battery_cells: 8,
  },
};

const flightController: CatalogFlightController = {
  id: "fc-good",
  brand: "ByFPV Demo",
  model: "FC",
  slug: "fc-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 3999,
  specifications: {
    controller_type: "Standalone FC",
    mcu: "F405",
    gyro: "ICM42688P",
    uart_count: 5,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 6.5,
  },
};

const incompatibleFlightController: CatalogFlightController = {
  ...flightController,
  id: "fc-bad",
  model: "FC incompatible",
  specifications: {
    ...flightController.specifications,
    min_battery_cells: 5,
    max_battery_cells: 8,
  },
};

const radioReceiver: CatalogRadioReceiver = {
  id: "rx-good",
  brand: "ByFPV Demo",
  model: "RX",
  slug: "rx-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 1799,
  specifications: {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink 2.4",
    frequency_band: "2.4 GHz",
    fc_connection: "UART",
    uart_count_required: 1,
    telemetry_supported: true,
    diversity_type: "True diversity",
    antenna_count: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    failsafe_supported: true,
    receiver_weight_grams: 2,
  },
};

const videoTransmitter: CatalogVideoTransmitter = {
  id: "vtx-good",
  brand: "Axisflying",
  model: "V4 5.8GHz",
  slug: "vtx-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 2499,
  specifications: {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: 2,
    max_battery_cells: 6,
    power_source: "direct-battery" as const,
    max_output_power_mw: 200,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "U.FL",
    pit_mode_supported: true,
    microphone_supported: false,
    vtx_weight_grams: 4.5,
  },
};

const incompatibleVideoAntenna: CatalogVideoAntenna = {
  id: "antenna-bad",
  brand: "ByFPV Demo",
  model: "Antenna 1.3GHz",
  slug: "antenna-bad",
  description: "Demo",
  imageUrl: null,
  priceCents: 1299,
  specifications: {
    antenna_type: "Omnidirectional",
    frequency_band: "1.3 GHz",
    polarization: "RHCP",
    connector_type: "SMA",
    gain_dbi: 2,
    impedance_ohms: 50,
    vswr: 1.4,
    max_input_power_watts: 2,
    cable_length_mm: 50,
    antenna_length_mm: 35,
    mounting_style: "Stubby",
    weather_resistant: false,
    antenna_weight_grams: 1.8,
  },
};

const compatibleVideoAntenna: CatalogVideoAntenna = {
  ...incompatibleVideoAntenna,
  id: "antenna-good",
  model: "Antenna 5.8GHz",
  specifications: {
    ...incompatibleVideoAntenna.specifications,
    frequency_band: "5.8 GHz",
    connector_type: "U.FL",
  },
};

const baseCatalogs: BuilderCatalogs = {
  frames: [frame],
  propellers: [propeller],
  motors: [motor],
  batteries: [battery],
  escs: [esc],
  flightControllers: [flightController],
  fcEscStacks: [],
  historicalFcEscStacks: [],
  radioReceivers: [radioReceiver],
  videoTransmitters: [videoTransmitter],
  gpsModules: [],
  buzzers: [],
  fpvCameras: [],
  videoAntennas: [incompatibleVideoAntenna],
  digitalVtxSystems: [],
};

const fullSelection = {
  ...createEmptyBuilderSelectionIds(),
  frameId: frame.id,
  propellerId: propeller.id,
  motorId: motor.id,
  batteryId: battery.id,
  escId: esc.id,
  flightControllerId: flightController.id,
  radioReceiverId: radioReceiver.id,
  videoTransmitterId: videoTransmitter.id,
};

describe("redirection quand aucune option n'est compatible", () => {
  it("propose de changer de VTX quand aucune antenne n'est compatible", () => {
    const state = getSelectionPageState({
      slug: "video-antenna",
      selection: fullSelection,
      catalogs: baseCatalogs,
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(
      "Aucune antenne compatible avec Axisflying V4 5.8GHz",
    );
    expect(state.changePrerequisiteRedirect).toEqual({
      prerequisiteKey: "videoTransmitter",
      path: "/builder/select/video-transmitter",
    });
  });

  it("n'affiche aucun message ni redirection tant qu'une antenne compatible existe", () => {
    const state = getSelectionPageState({
      slug: "video-antenna",
      selection: fullSelection,
      catalogs: {
        ...baseCatalogs,
        videoAntennas: [incompatibleVideoAntenna, compatibleVideoAntenna],
      },
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBeNull();
    expect(state.changePrerequisiteRedirect).toBeNull();
  });

  it("propose de changer de batterie quand aucun ESC n'est compatible", () => {
    const selection = {
      ...createEmptyBuilderSelectionIds(),
      frameId: frame.id,
      propellerId: propeller.id,
      motorId: motor.id,
      batteryId: battery.id,
    };

    const state = getSelectionPageState({
      slug: "esc",
      selection,
      catalogs: { ...baseCatalogs, escs: [incompatibleEsc] },
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe("Aucun ESC compatible avec Tattu R-Line 4.0");
    expect(state.changePrerequisiteRedirect).toEqual({
      prerequisiteKey: "battery",
      path: "/builder/select/battery",
    });
  });

  it("ne propose aucune redirection pour le contrôleur de vol (double prérequis)", () => {
    const selection = {
      ...createEmptyBuilderSelectionIds(),
      frameId: frame.id,
      propellerId: propeller.id,
      motorId: motor.id,
      batteryId: battery.id,
      escId: esc.id,
    };

    const state = getSelectionPageState({
      slug: "flight-controller",
      selection,
      catalogs: {
        ...baseCatalogs,
        flightControllers: [incompatibleFlightController],
      },
    t: testFrenchCompatTranslator,
    });

    expect(state.changePrerequisiteRedirect).toBeNull();
  });

  it("ne propose aucune redirection pour l'émetteur vidéo (prérequis multiples)", () => {
    const selection = {
      ...createEmptyBuilderSelectionIds(),
      frameId: frame.id,
      propellerId: propeller.id,
      motorId: motor.id,
      batteryId: battery.id,
      escId: esc.id,
      flightControllerId: flightController.id,
      radioReceiverId: radioReceiver.id,
    };

    const state = getSelectionPageState({
      slug: "video-transmitter",
      selection,
      catalogs: {
        ...baseCatalogs,
        videoTransmitters: [
          {
            ...videoTransmitter,
            id: "vtx-bad",
            specifications: {
              ...videoTransmitter.specifications,
              min_battery_cells: 8,
              max_battery_cells: 12,
            },
          },
        ],
      },
      t: testFrenchCompatTranslator,
    });

    expect(state.changePrerequisiteRedirect).toBeNull();
  });
});
