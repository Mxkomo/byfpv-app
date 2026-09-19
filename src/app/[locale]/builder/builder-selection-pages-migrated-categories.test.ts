import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogBuzzer } from "@/features/catalog/buzzer-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogFpvCamera } from "@/features/catalog/fpv-camera-catalog";
import type { CatalogGpsModule } from "@/features/catalog/gps-module-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import type { CatalogVideoAntenna } from "@/features/catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import { getBuilderComponentRoute } from "../../../features/builder/builder-component-routes";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  getBuilderDashboardSlotStates,
} from "./builder-dashboard-state";
import {
  getSelectionPageState,
  type SelectableComponentRouteSlug,
} from "./builder-selection-adapters";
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
    camera_widths_mm: [14, 19],
    frame_weight_grams: 118,
    frame_format: "freestyle-x",
    digital_vtx_mount_patterns_mm: null,
  },
};

const propeller: CatalogPropeller = {
  id: "prop-good",
  brand: "ByFPV Demo",
  model: "Propeller compatible",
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

const incompatiblePropeller: CatalogPropeller = {
  ...propeller,
  id: "prop-bad",
  model: "Propeller incompatible",
  specifications: {
    ...propeller.specifications,
    diameter_inches: 6,
  },
};

const motor: CatalogMotor = {
  id: "motor-good",
  brand: "ByFPV Demo",
  model: "Motor compatible",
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

const incompatibleMotor: CatalogMotor = {
  ...motor,
  id: "motor-bad",
  model: "Motor incompatible",
  specifications: {
    ...motor.specifications,
    mount_pattern_mm: "25x25",
  },
};

const battery: CatalogBattery = {
  id: "battery-good",
  brand: "ByFPV Demo",
  model: "Battery compatible",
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

const incompatibleBattery: CatalogBattery = {
  ...battery,
  id: "battery-bad",
  model: "Battery incompatible",
  specifications: {
    ...battery.specifications,
    cell_count: 8,
  },
};

const esc: CatalogEsc = {
  id: "esc-good",
  brand: "ByFPV Demo",
  model: "ESC compatible",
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
  model: "FC compatible",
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
  model: "RX compatible",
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

const incompatibleRadioReceiver: CatalogRadioReceiver = {
  ...radioReceiver,
  id: "rx-bad",
  model: "RX incompatible",
  specifications: {
    ...radioReceiver.specifications,
    uart_count_required: 6,
  },
};

const videoTransmitter: CatalogVideoTransmitter = {
  id: "vtx-good",
  brand: "ByFPV Demo",
  model: "VTX compatible",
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

const incompatibleVideoTransmitter: CatalogVideoTransmitter = {
  ...videoTransmitter,
  id: "vtx-bad",
  model: "VTX incompatible",
  specifications: {
    ...videoTransmitter.specifications,
    min_battery_cells: 5,
    max_battery_cells: 8,
  },
};

const gpsModule: CatalogGpsModule = {
  id: "gps-good",
  brand: "ByFPV Demo",
  model: "GPS compatible",
  slug: "gps-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 1299,
  specifications: {
    module_type: "GPS",
    fc_connection: "UART",
    uart_count_required: 1,
    supported_constellations: "GPS+GLONASS",
    update_rate_hz: 5,
    position_accuracy_meters: 2.5,
    cold_start_time_seconds: 30,
    hot_start_time_seconds: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    compass_supported: false,
    antenna_type: "Ceramic patch",
    gps_weight_grams: 4,
  },
};

const incompatibleGpsModule: CatalogGpsModule = {
  ...gpsModule,
  id: "gps-bad",
  model: "GPS incompatible",
  specifications: {
    ...gpsModule.specifications,
    uart_count_required: 5,
  },
};

const buzzer: CatalogBuzzer = {
  id: "buzzer-good",
  brand: "ByFPV Demo",
  model: "Buzzer compatible",
  slug: "buzzer-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 999,
  specifications: {
    buzzer_type: "Autonomous lost model buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: 2,
    max_battery_cells: 6,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 20,
    backup_runtime_minutes: 20,
    sound_level_db: 85,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: true,
    mounting_style: "Adhesive pad",
    buzzer_weight_grams: 2.5,
  },
};

const incompatibleBuzzer: CatalogBuzzer = {
  ...buzzer,
  id: "buzzer-bad",
  model: "Buzzer incompatible",
  specifications: {
    ...buzzer.specifications,
    min_battery_cells: 5,
    max_battery_cells: 8,
  },
};

const fpvCamera: CatalogFpvCamera = {
  id: "camera-good",
  brand: "ByFPV Demo",
  model: "Camera compatible",
  slug: "camera-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 2499,
  specifications: {
    camera_type: "FPV camera",
    video_system: "Analog",
    sensor_type: "CMOS",
    aspect_ratio: "4:3",
    video_resolution: "1200 TVL",
    frame_rate_fps: 60,
    field_of_view_degrees: 160,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 36,
    camera_format: "Nano",
    camera_width_mm: 14,
    low_light_supported: true,
    camera_weight_grams: 3.5,
  },
};

const incompatibleFpvCamera: CatalogFpvCamera = {
  ...fpvCamera,
  id: "camera-bad",
  model: "Camera incompatible",
  specifications: {
    ...fpvCamera.specifications,
    video_system: "Digital",
  },
};

const videoAntenna: CatalogVideoAntenna = {
  id: "antenna-good",
  brand: "ByFPV Demo",
  model: "Antenna compatible",
  slug: "antenna-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 1299,
  specifications: {
    antenna_type: "Omnidirectional",
    frequency_band: "5.8 GHz",
    polarization: "RHCP",
    connector_type: "U.FL",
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

const incompatibleVideoAntenna: CatalogVideoAntenna = {
  ...videoAntenna,
  id: "antenna-bad",
  model: "Antenna incompatible",
  specifications: {
    ...videoAntenna.specifications,
    frequency_band: "1.3 GHz",
    connector_type: "SMA",
  },
};

const catalogs: BuilderCatalogs = {
  frames: [frame],
  propellers: [propeller, incompatiblePropeller],
  motors: [motor, incompatibleMotor],
  batteries: [battery, incompatibleBattery],
  escs: [esc, incompatibleEsc],
  flightControllers: [flightController, incompatibleFlightController],
  fcEscStacks: [],
  historicalFcEscStacks: [],
  radioReceivers: [radioReceiver, incompatibleRadioReceiver],
  videoTransmitters: [videoTransmitter, incompatibleVideoTransmitter],
  gpsModules: [gpsModule, incompatibleGpsModule],
  buzzers: [buzzer, incompatibleBuzzer],
  fpvCameras: [fpvCamera, incompatibleFpvCamera],
  videoAntennas: [videoAntenna, incompatibleVideoAntenna],
  digitalVtxSystems: [],
};

const completeSelection: BuilderSelectionIds = {
  frameId: frame.id,
  propellerId: propeller.id,
  motorId: motor.id,
  batteryId: battery.id,
    fcEscStackId: "",
  escId: esc.id,
  flightControllerId: flightController.id,
  radioReceiverId: radioReceiver.id,
  videoTransmitterId: videoTransmitter.id,
  gpsModuleId: gpsModule.id,
  buzzerId: buzzer.id,
  fpvCameraId: fpvCamera.id,
  videoAntennaId: videoAntenna.id,
  digitalVtxSystemId: "",
};

const migratedCategories = [
  ["propeller", propeller.id, incompatiblePropeller.id, "frame"],
  ["motor", motor.id, incompatibleMotor.id, "frame"],
  ["battery", battery.id, incompatibleBattery.id, "motor"],
  ["esc", esc.id, incompatibleEsc.id, "battery"],
  [
    "flight-controller",
    flightController.id,
    incompatibleFlightController.id,
    "battery",
  ],
  [
    "radio-receiver",
    radioReceiver.id,
    incompatibleRadioReceiver.id,
    "flightController",
  ],
  [
    "video-transmitter",
    videoTransmitter.id,
    incompatibleVideoTransmitter.id,
    "battery",
  ],
  [
    "gps-module",
    gpsModule.id,
    incompatibleGpsModule.id,
    "flightController",
  ],
  [
    "fpv-camera",
    fpvCamera.id,
    incompatibleFpvCamera.id,
    "videoTransmitter",
  ],
  [
    "video-antenna",
    videoAntenna.id,
    incompatibleVideoAntenna.id,
    "videoTransmitter",
  ],
] as const satisfies readonly [
  SelectableComponentRouteSlug,
  string,
  string,
  string,
][];

function stateFor(slug: SelectableComponentRouteSlug, selection = completeSelection) {
  return getSelectionPageState({ slug, selection, catalogs, t: testFrenchCompatTranslator });
}

describe.each(migratedCategories)(
  "catégorie migrée %s",
  (slug, compatibleId, incompatibleId, missingPrerequisiteTarget) => {
    it("reconnaît la route comme migrée", () => {
      expect(getBuilderComponentRoute(slug)?.path).toBe(
        `/builder/select/${slug}`,
      );
    });

    it("résout une sélection valide et produit l'action Modifier sur le dashboard", () => {
      const slot = getBuilderDashboardSlotStates({
        selection: completeSelection,
        catalogs,
      }).find((candidate) => candidate.category.slug === slug);

      expect(slot?.value).not.toBeNull();
      expect(slot?.actionLabel).toBe("modify");
      expect(slot?.href).toBe(`/builder/select/${slug}`);
    });

    it("désactive l'action du dashboard avec une raison si un prérequis manque", () => {
      const slot = getBuilderDashboardSlotStates({
        selection: createEmptyBuilderSelectionIds(),
        catalogs,
      }).find((candidate) => candidate.category.slug === slug);

      expect(slot?.isDisabled).toBe(true);
      expect(slot?.href).toBeNull();
      expect(slot?.message).toEqual({
        kind: "missingPrerequisite",
        target: missingPrerequisiteTarget,
      });
    });

    it("active une option compatible dans l'adaptateur de page", () => {
      const option = stateFor(slug).options.find(
        (candidate) => candidate.component.id === compatibleId,
      );

      expect(option?.isCompatible).toBe(true);
      expect(option?.isDisabled).toBe(false);
    });

    it("désactive une option incompatible avec au moins une raison", () => {
      const option = stateFor(slug).options.find(
        (candidate) => candidate.component.id === incompatibleId,
      );

      expect(option?.isCompatible).toBe(false);
      expect(option?.isDisabled).toBe(true);
      expect(option?.incompatibilityMessages.length).toBeGreaterThan(0);
    });
  },
);

describe("catégorie migrée buzzer (aucune vérification de compatibilité)", () => {
  // Le buzzer est retiré de la table migratedCategories ci-dessus : voir
  // l'audit du 2026-09-18 — plus de vérification batterie↔buzzer (tous les
  // buzzers réels du catalogue sont alimentés par le rail 5V du FC, jamais
  // par le nombre de cellules de la batterie principale). `buzzer` et
  // `incompatibleBuzzer` ne diffèrent que par leur plage de cellules
  // déclarée ; les deux doivent maintenant s'afficher compatibles.
  it("reconnaît la route comme migrée", () => {
    expect(getBuilderComponentRoute("buzzer")?.path).toBe(
      "/builder/select/buzzer",
    );
  });

  it("résout une sélection valide et produit l'action Modifier sur le dashboard", () => {
    const slot = getBuilderDashboardSlotStates({
      selection: completeSelection,
      catalogs,
    }).find((candidate) => candidate.category.slug === "buzzer");

    expect(slot?.value).not.toBeNull();
    expect(slot?.actionLabel).toBe("modify");
    expect(slot?.href).toBe("/builder/select/buzzer");
  });

  it("désactive l'action du dashboard avec une raison si un prérequis manque", () => {
    const slot = getBuilderDashboardSlotStates({
      selection: createEmptyBuilderSelectionIds(),
      catalogs,
    }).find((candidate) => candidate.category.slug === "buzzer");

    expect(slot?.isDisabled).toBe(true);
    expect(slot?.href).toBeNull();
    expect(slot?.message).toEqual({
      kind: "missingPrerequisite",
      target: "battery",
    });
  });

  it("affiche compatible pour un buzzer dans la plage déclarée", () => {
    const option = stateFor("buzzer").options.find(
      (candidate) => candidate.component.id === buzzer.id,
    );

    expect(option?.isCompatible).toBe(true);
    expect(option?.isDisabled).toBe(false);
  });

  it("affiche aussi compatible pour un buzzer dont la plage déclarée ne correspond pas à la batterie (plus de faux 'incompatible')", () => {
    const option = stateFor("buzzer").options.find(
      (candidate) => candidate.component.id === incompatibleBuzzer.id,
    );

    expect(option?.isCompatible).toBe(true);
    expect(option?.isDisabled).toBe(false);
    expect(option?.incompatibilityMessages).toEqual([]);
  });
});
