import { describe, expect, it } from "vitest";
import type { BuilderComponentRouteSlug } from "../../../features/builder/builder-component-routes";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  applyBuilderSelectionChange,
} from "./builder-selection-adapters";
import {
  BYFPV_BUILDER_SELECTION_STORAGE_KEY,
  parsePersistedBuilderSelection as parsePersistedBuilderSelectionWithCatalogs,
  readPersistedBuilderSelection as readPersistedBuilderSelectionWithCatalogs,
  removePersistedBuilderSelection,
  serializeBuilderSelection,
  writePersistedBuilderSelection,
  type BuilderSelectionStorage,
} from "./builder-selection-persistence";
import { sanitizeBuilderSelectionIds } from "./builder-selection-sanitizer";
import {
  areBuilderSelectionIdsEqual,
  createEmptyBuilderSelectionIds,
  isBuilderSelectionEmpty,
} from "./builder-selection-state";

class MemoryStorage implements BuilderSelectionStorage {
  items = new Map<string, string>();

  getItem(key: string) {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.items.set(key, value);
  }

  removeItem(key: string) {
    this.items.delete(key);
  }
}

const throwingStorage: BuilderSelectionStorage = {
  getItem() {
    throw new Error("storage unavailable");
  },
  setItem() {
    throw new Error("storage unavailable");
  },
  removeItem() {
    throw new Error("storage unavailable");
  },
};

const frame = {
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
    frame_format: "Freestyle",
    digital_vtx_mount_patterns_mm: null,
  },
};

const propeller = {
  id: "prop-good",
  brand: "ByFPV Demo",
  model: "Propeller",
  slug: "prop-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 449,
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

const incompatiblePropeller = {
  ...propeller,
  id: "prop-bad",
  model: "Propeller incompatible",
  specifications: {
    ...propeller.specifications,
    diameter_inches: 6,
  },
};

const motor = {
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

const incompatibleMotor = {
  ...motor,
  id: "motor-bad",
  model: "Motor incompatible",
  specifications: {
    ...motor.specifications,
    mount_pattern_mm: "19x19",
  },
};

const battery = {
  id: "battery-good",
  brand: "ByFPV Demo",
  model: "Battery",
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

const esc = {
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

const flightController = {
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

const radioReceiver = {
  id: "rx-good",
  brand: "ByFPV Demo",
  model: "RX",
  slug: "rx-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 1799,
  specifications: {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink",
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

const videoTransmitter = {
  id: "vtx-good",
  brand: "ByFPV Demo",
  model: "VTX",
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

const incompatibleVideoTransmitter = {
  ...videoTransmitter,
  id: "vtx-bad",
  model: "VTX incompatible",
  specifications: {
    ...videoTransmitter.specifications,
    max_battery_cells: 3,
  },
};

const gpsModule = {
  id: "gps-good",
  brand: "ByFPV Demo",
  model: "GPS",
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

const incompatibleGpsModule = {
  ...gpsModule,
  id: "gps-bad",
  model: "GPS incompatible",
  specifications: {
    ...gpsModule.specifications,
    uart_count_required: 4,
  },
};

const buzzer = {
  id: "buzzer-good",
  brand: "ByFPV Demo",
  model: "Buzzer",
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

const fpvCamera = {
  id: "camera-good",
  brand: "ByFPV Demo",
  model: "Camera",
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

const videoAntenna = {
  id: "antenna-good",
  brand: "ByFPV Demo",
  model: "Antenna",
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

const catalogs = {
  frames: [frame],
  propellers: [propeller, incompatiblePropeller],
  motors: [motor, incompatibleMotor],
  batteries: [battery],
  escs: [esc],
  flightControllers: [flightController],
  fcEscStacks: [],
  historicalFcEscStacks: [],
  radioReceivers: [radioReceiver],
  videoTransmitters: [videoTransmitter, incompatibleVideoTransmitter],
  gpsModules: [gpsModule, incompatibleGpsModule],
  buzzers: [buzzer],
  fpvCameras: [fpvCamera],
  videoAntennas: [videoAntenna],
  digitalVtxSystems: [],
} satisfies BuilderCatalogs;

const parsePersistedBuilderSelection = (value: string | null) =>
  parsePersistedBuilderSelectionWithCatalogs(value, catalogs);
const readPersistedBuilderSelection = (storage: BuilderSelectionStorage) =>
  readPersistedBuilderSelectionWithCatalogs(storage, catalogs);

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

describe("builder selection persistence", () => {
  it("diffère la migration V1 jusqu'aux catalogues de stockage réels", () => {
    const bundleId = "11111111-1111-4111-8111-111111111111";
    const legacySelection = {
      frameId: frame.id, propellerId: propeller.id, motorId: motor.id, batteryId: battery.id,
      escId: `bundle:${bundleId}:esc`, flightControllerId: `bundle:${bundleId}:flight-controller`,
      radioReceiverId: "", videoTransmitterId: "", gpsModuleId: "", buzzerId: "",
      fpvCameraId: "", videoAntennaId: "",
    };
    const resolved = parsePersistedBuilderSelectionWithCatalogs(
      JSON.stringify({ version: 1, selection: legacySelection }),
      { fcEscStacks: [{ id: bundleId } as BuilderCatalogs["fcEscStacks"][number]], historicalFcEscStacks: [] },
    );

    expect(resolved).toMatchObject({ fcEscStackId: bundleId, escId: "", flightControllerId: "" });
  });

  it("sérialise une sélection complète dans un payload versionné", () => {
    const serialized = serializeBuilderSelection(completeSelection);

    expect(JSON.parse(serialized ?? "")).toEqual({
      version: 2,
      selection: completeSelection,
    });
  });

  it("parse une sélection persistée valide", () => {
    expect(
      parsePersistedBuilderSelection(
        JSON.stringify({ version: 2, selection: completeSelection }),
      ),
    ).toEqual(completeSelection);
  });

  it("refuse un JSON invalide", () => {
    expect(parsePersistedBuilderSelection("{invalid")).toBeNull();

    const storage = new MemoryStorage();
    storage.setItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY, "{invalid");

    expect(readPersistedBuilderSelection(storage)).toBeNull();
    expect(storage.getItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY)).toBeNull();
  });

  it("refuse une version inconnue", () => {
    for (const version of [0, 3]) {
      expect(
        parsePersistedBuilderSelection(
          JSON.stringify({ version, selection: completeSelection }),
        ),
      ).toBeNull();
    }
  });

  it("refuse un champ manquant", () => {
    const selectionWithoutFrame: Partial<BuilderSelectionIds> = {
      ...completeSelection,
    };
    delete selectionWithoutFrame.frameId;

    expect(
      parsePersistedBuilderSelection(
        JSON.stringify({ version: 1, selection: selectionWithoutFrame }),
      ),
    ).toBeNull();
    expect(
      parsePersistedBuilderSelection(
        JSON.stringify({ version: 1, selection: completeSelection, extra: true }),
      ),
    ).toBeNull();
    expect(
      parsePersistedBuilderSelection(
        JSON.stringify({
          version: 1,
          selection: { ...completeSelection, extraId: "extra" },
        }),
      ),
    ).toBeNull();
    expect(
      parsePersistedBuilderSelection(
        JSON.stringify({ version: 1, selection: null }),
      ),
    ).toBeNull();
  });

  it("refuse un ID non textuel", () => {
    expect(
      parsePersistedBuilderSelection(
        JSON.stringify({
          version: 1,
          selection: { ...completeSelection, frameId: 42 },
        }),
      ),
    ).toBeNull();
  });

  it("supprime la clé au lieu d'écrire une sélection vide", () => {
    const storage = new MemoryStorage();
    storage.setItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY, "existing");

    writePersistedBuilderSelection(storage, createEmptyBuilderSelectionIds());

    expect(storage.getItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY)).toBeNull();
  });

  it("ne propage aucune exception quand le Storage lance une erreur", () => {
    expect(() => readPersistedBuilderSelection(throwingStorage)).not.toThrow();
    expect(() =>
      writePersistedBuilderSelection(throwingStorage, completeSelection),
    ).not.toThrow();
    expect(() => removePersistedBuilderSelection(throwingStorage)).not.toThrow();
  });
});

describe("builder selection sanitization", () => {
  it("conserve une sélection complète valide", () => {
    expect(sanitizeBuilderSelectionIds(completeSelection, catalogs)).toEqual({
      ...completeSelection,
      fcEscStackId: "",
    });
  });

  it("ne mute pas la sélection à assainir", () => {
    const snapshot = structuredClone(completeSelection);

    sanitizeBuilderSelectionIds(completeSelection, catalogs);

    expect(completeSelection).toEqual(snapshot);
  });

  it("supprime une frame introuvable", () => {
    expect(
      sanitizeBuilderSelectionIds(
        { ...completeSelection, frameId: "missing-frame" },
        catalogs,
      ).frameId,
    ).toBe("");
  });

  it("supprime logiquement les dépendances d'une frame introuvable", () => {
    expect(
      sanitizeBuilderSelectionIds(
        { ...completeSelection, frameId: "missing-frame" },
        catalogs,
      ),
    ).toEqual(createEmptyBuilderSelectionIds());
  });

  it("supprime une hélice devenue incompatible", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      { ...completeSelection, propellerId: incompatiblePropeller.id },
      catalogs,
    );

    expect(sanitized.propellerId).toBe("");
    expect(sanitized.motorId).toBe("");
  });

  it("supprime un moteur devenu incompatible", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      { ...completeSelection, motorId: incompatibleMotor.id },
      catalogs,
    );

    expect(sanitized.motorId).toBe("");
    expect(sanitized.batteryId).toBe("");
  });

  it("supprime une batterie introuvable", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      { ...completeSelection, batteryId: "missing-battery" },
      catalogs,
    );

    expect(sanitized.batteryId).toBe("");
    expect(sanitized.buzzerId).toBe("");
  });

  it("supprime un VTX incompatible", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      {
        ...completeSelection,
        videoTransmitterId: incompatibleVideoTransmitter.id,
      },
      catalogs,
    );

    expect(sanitized.videoTransmitterId).toBe("");
    expect(sanitized.gpsModuleId).toBe("");
  });

  it("conserve le buzzer lors d'un VTX valide", () => {
    expect(
      sanitizeBuilderSelectionIds(completeSelection, catalogs).buzzerId,
    ).toBe(buzzer.id);
  });

  it("conserve la caméra et l'antenne lorsqu'elles restent valides", () => {
    const sanitized = sanitizeBuilderSelectionIds(completeSelection, catalogs);

    expect(sanitized.fpvCameraId).toBe(fpvCamera.id);
    expect(sanitized.videoAntennaId).toBe(videoAntenna.id);
  });

  it("supprime un GPS devenu incompatible", () => {
    const sanitized = sanitizeBuilderSelectionIds(
      { ...completeSelection, gpsModuleId: incompatibleGpsModule.id },
      catalogs,
    );

    expect(sanitized.gpsModuleId).toBe("");
    expect(sanitized.buzzerId).toBe(buzzer.id);
  });

  it("conserve l'ordre canonique en appliquant les vraies cascades", () => {
    const expectedChanges = [
      ["frame", frame.id],
      ["propeller", propeller.id],
      ["motor", motor.id],
      ["battery", battery.id],
      ["esc", esc.id],
      ["flight-controller", flightController.id],
      ["radio-receiver", radioReceiver.id],
      ["video-transmitter", videoTransmitter.id],
      ["gps-module", gpsModule.id],
      ["buzzer", buzzer.id],
      ["fpv-camera", fpvCamera.id],
      ["video-antenna", videoAntenna.id],
    ] as const satisfies readonly [BuilderComponentRouteSlug, string][];
    const expected = expectedChanges.reduce(
      (selection, [slug, componentId]) =>
        applyBuilderSelectionChange(selection, slug, componentId),
      createEmptyBuilderSelectionIds(),
    );

    expect(sanitizeBuilderSelectionIds(completeSelection, catalogs)).toEqual(
      expected,
    );
  });
});

describe("builder selection state helpers", () => {
  it("détecte l'égalité de deux sélections identiques", () => {
    expect(
      areBuilderSelectionIdsEqual(completeSelection, { ...completeSelection }),
    ).toBe(true);
  });

  it("détecte une différence sur un seul ID", () => {
    expect(
      areBuilderSelectionIdsEqual(completeSelection, {
        ...completeSelection,
        frameId: "other-frame",
      }),
    ).toBe(false);
  });

  it("détecte une sélection entièrement vide", () => {
    expect(isBuilderSelectionEmpty(createEmptyBuilderSelectionIds())).toBe(true);
  });

  it("produit un reset avec exactement quatorze IDs vides", () => {
    expect(Object.values(createEmptyBuilderSelectionIds())).toEqual([
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ]);
  });
});
