import { describe, expect, it } from "vitest";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  canShareBuilderSelection,
  createBuilderSharePath,
} from "./builder-selection-share";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import { getBuilderSelectionProgress } from "./builder-dashboard-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import {
  addSavedBuilderConfiguration,
  BYFPV_SAVED_BUILDS_STORAGE_KEY,
  deleteSavedBuilderConfiguration,
  duplicateSavedBuilderConfiguration,
  findSavedBuilderConfigurationById,
  parseSavedBuilderConfigurations as parseSavedBuilderConfigurationsWithCatalogs,
  readSavedBuilderConfigurationsOwner,
  readSavedBuilderConfigurations as readSavedBuilderConfigurationsWithCatalogs,
  renameSavedBuilderConfiguration,
  replaceSavedBuilderConfigurationSelection,
  resolveSavedBuilderConfiguration,
  resolveSavedBuilderConfigurationsForUser,
  serializeSavedBuilderConfigurations,
  sortSavedBuilderConfigurations,
  writeSavedBuilderConfigurations,
  writeSavedBuilderConfigurationsOwner,
  type SavedBuilderConfiguration,
} from "./saved-builder-configurations";
import { getBuilderResult } from "../../../features/builder/builder-result";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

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

const withdrawnBundleId = "22222222-2222-4222-8222-222222222222";
const withdrawnStack = {
  id: withdrawnBundleId,
  brand: "ByFPV Test Lab",
  model: "Stack retirée",
  slug: "withdrawn-review-stack",
  description: null,
  imageUrl: null,
  mountPatternMm: "20x20",
  fcEscConnection: "board-to-board",
  stackHeightMm: null,
  totalWeightGrams: 23,
  priceCents: null,
  market: "FR" as const,
  catalogStatus: "withdrawn" as const,
  flightControllerSpecifications: flightController.specifications,
  escSpecifications: esc.specifications,
};

const catalogs = {
  frames: [frame],
  propellers: [propeller],
  motors: [motor],
  batteries: [battery],
  escs: [esc],
  flightControllers: [flightController],
  fcEscStacks: [],
  historicalFcEscStacks: [withdrawnStack],
  radioReceivers: [radioReceiver],
  videoTransmitters: [videoTransmitter],
  gpsModules: [gpsModule],
  buzzers: [buzzer],
  fpvCameras: [fpvCamera],
  videoAntennas: [videoAntenna],
  digitalVtxSystems: [],
} satisfies BuilderCatalogs;

const parseSavedBuilderConfigurations = (value: string | null) =>
  parseSavedBuilderConfigurationsWithCatalogs(value, catalogs);
const readSavedBuilderConfigurations = (storage: import("./builder-selection-persistence").BuilderSelectionStorage) =>
  readSavedBuilderConfigurationsWithCatalogs(storage, catalogs);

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

const createdAt = "2026-07-13T10:00:00.000Z";
const updatedAt = "2026-07-13T11:00:00.000Z";
const laterUpdatedAt = "2026-07-13T12:00:00.000Z";

class MemoryStorage {
  values = new Map<string, string>();
  removedKeys: string[] = [];

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  removeItem(key: string) {
    this.removedKeys.push(key);
    this.values.delete(key);
  }
}

const throwingStorage = {
  getItem() {
    throw new Error("blocked");
  },
  setItem() {
    throw new Error("blocked");
  },
  removeItem() {
    throw new Error("blocked");
  },
};

function makeBuild(
  overrides: Partial<SavedBuilderConfiguration> = {},
): SavedBuilderConfiguration {
  return {
    id: "build-1",
    name: "Demo build",
    createdAt,
    updatedAt,
    selection: completeSelection,
    ...overrides,
  };
}

function libraryFor(builds: SavedBuilderConfiguration[]) {
  return JSON.stringify({ version: 1, builds });
}

function expectAddedBuilds(
  result: ReturnType<typeof addSavedBuilderConfiguration>,
) {
  expect(result.ok).toBe(true);

  if (!result.ok) {
    throw new Error(result.error);
  }

  return result.builds;
}

describe("saved builder configurations parsing and storage", () => {
  it("parse une bibliothèque valide", () => {
    expect(parseSavedBuilderConfigurations(libraryFor([makeBuild()]))).toEqual([
      makeBuild(),
    ]);
  });

  it("refuse une version inconnue", () => {
    expect(
      parseSavedBuilderConfigurations(
        JSON.stringify({ version: 2, builds: [makeBuild()] }),
      ),
    ).toBeNull();
  });

  it("refuse les champs supplémentaires", () => {
    expect(
      parseSavedBuilderConfigurations(
        JSON.stringify({ version: 1, builds: [makeBuild()], extra: true }),
      ),
    ).toBeNull();
    expect(
      parseSavedBuilderConfigurations(
        libraryFor([{ ...makeBuild(), extra: true } as SavedBuilderConfiguration]),
      ),
    ).toBeNull();
  });

  it("refuse un ID dupliqué", () => {
    expect(
      parseSavedBuilderConfigurations(
        libraryFor([makeBuild(), makeBuild({ name: "Second" })]),
      ),
    ).toBeNull();
    expect(
      serializeSavedBuilderConfigurations([
        makeBuild(),
        makeBuild({ name: "Second" }),
      ]),
    ).toBeNull();
  });

  it("refuse un nom invalide", () => {
    expect(
      parseSavedBuilderConfigurations(libraryFor([makeBuild({ name: "   " })])),
    ).toBeNull();
    expect(
      parseSavedBuilderConfigurations(libraryFor([makeBuild({ name: "x".repeat(81) })])),
    ).toBeNull();
  });

  it("refuse un timestamp invalide", () => {
    expect(
      parseSavedBuilderConfigurations(
        libraryFor([makeBuild({ createdAt: "not-a-date" })]),
      ),
    ).toBeNull();
    expect(
      parseSavedBuilderConfigurations(
        libraryFor([makeBuild({ createdAt: updatedAt, updatedAt: createdAt })]),
      ),
    ).toBeNull();
    expect(
      renameSavedBuilderConfiguration({
        builds: [makeBuild()],
        id: "build-1",
        name: "Renamed",
        now: () => "2026-07-13T09:00:00.000Z",
      }),
    ).toEqual([makeBuild()]);
    expect(
      replaceSavedBuilderConfigurationSelection({
        builds: [makeBuild()],
        id: "build-1",
        selection: { ...completeSelection, videoAntennaId: "" },
        now: () => "2026-07-13T09:00:00.000Z",
      }),
    ).toEqual([makeBuild()]);
  });

  it("supprime la clé pour une liste vide", () => {
    const storage = new MemoryStorage();

    writeSavedBuilderConfigurations(storage, []);

    expect(storage.removedKeys).toEqual([BYFPV_SAVED_BUILDS_STORAGE_KEY]);
    expect(serializeSavedBuilderConfigurations([])).toBeNull();
  });

  it("ne lève pas quand Storage lance une erreur", () => {
    const storage = new MemoryStorage();
    const validLibrary = serializeSavedBuilderConfigurations([makeBuild()]);

    if (!validLibrary) throw new Error("Expected a valid library");

    storage.setItem(BYFPV_SAVED_BUILDS_STORAGE_KEY, validLibrary);
    writeSavedBuilderConfigurations(storage, [makeBuild({ id: "" })]);

    expect(storage.getItem(BYFPV_SAVED_BUILDS_STORAGE_KEY)).toBe(validLibrary);
    expect(storage.removedKeys).toEqual([]);
    expect(readSavedBuilderConfigurations(throwingStorage)).toEqual([]);
    expect(() =>
      writeSavedBuilderConfigurations(throwingStorage, [makeBuild()]),
    ).not.toThrow();
  });
});

describe("saved builder configurations operations", () => {
  it("ajoute une configuration", () => {
    const builds = expectAddedBuilds(
      addSavedBuilderConfiguration({
        builds: [],
        name: "Demo",
        selection: completeSelection,
        generateId: () => "build-1",
        now: () => createdAt,
      }),
    );

    expect(builds).toHaveLength(1);
  });

  it("utilise une génération déterministe de l’ID et des dates", () => {
    const builds = expectAddedBuilds(
      addSavedBuilderConfiguration({
        builds: [],
        name: "  Demo  ",
        selection: completeSelection,
        generateId: () => "deterministic-id",
        now: () => createdAt,
      }),
    );

    expect(builds[0]).toMatchObject({
      id: "deterministic-id",
      name: "Demo",
      createdAt,
      updatedAt: createdAt,
    });
    expect(builds[0].selection).toEqual(completeSelection);
    expect(parseSavedBuilderConfigurations(serializeSavedBuilderConfigurations(builds))).toEqual(
      builds,
    );
  });

  it("rejette une sélection vide", () => {
    const builds = [makeBuild()];

    expect(
      addSavedBuilderConfiguration({
        builds,
        name: "Empty",
        selection: createEmptyBuilderSelectionIds(),
        generateId: () => "empty",
        now: () => laterUpdatedAt,
      }),
    ).toEqual({ ok: false, error: "invalid" });
  });

  it("rejette au-delà de trente entrées", () => {
    const builds = Array.from({ length: 30 }, (_, index) =>
      makeBuild({ id: `build-${index}`, name: `Build ${index}` }),
    );

    expect(
      addSavedBuilderConfiguration({
        builds,
        name: "Too many",
        selection: completeSelection,
        generateId: () => "build-31",
        now: () => laterUpdatedAt,
      }),
    ).toEqual({ ok: false, error: "invalid" });
    expect(
      addSavedBuilderConfiguration({
        builds: [makeBuild()],
        name: "Duplicate",
        selection: completeSelection,
        generateId: () => "build-1",
        now: () => laterUpdatedAt,
      }),
    ).toEqual({ ok: false, error: "invalid" });
  });

  it("renomme et met à jour updatedAt", () => {
    expect(
      renameSavedBuilderConfiguration({
        builds: [makeBuild()],
        id: "build-1",
        name: "  Renamed  ",
        now: () => laterUpdatedAt,
      })[0],
    ).toMatchObject({ name: "Renamed", updatedAt: laterUpdatedAt });
  });

  it("supprime sans muter la source", () => {
    const builds = [makeBuild(), makeBuild({ id: "build-2" })];
    const result = deleteSavedBuilderConfiguration(builds, "build-1");

    expect(result).toEqual([makeBuild({ id: "build-2" })]);
    expect(builds).toHaveLength(2);
  });

  it("remplace la sélection", () => {
    const nextSelection = { ...completeSelection, videoAntennaId: "" };

    expect(
      replaceSavedBuilderConfigurationSelection({
        builds: [makeBuild()],
        id: "build-1",
        selection: nextSelection,
        now: () => laterUpdatedAt,
      })[0],
    ).toMatchObject({ selection: nextSelection, updatedAt: laterUpdatedAt });
  });

  it("recherche par ID", () => {
    const expected = makeBuild({ id: "build-2" });

    expect(findSavedBuilderConfigurationById([makeBuild(), expected], "build-2")).toBe(
      expected,
    );
  });

  it("trie par date décroissante", () => {
    expect(
      sortSavedBuilderConfigurations([
        makeBuild({ id: "old", updatedAt }),
        makeBuild({ id: "new", updatedAt: laterUpdatedAt }),
      ]).map((build) => build.id),
    ).toEqual(["new", "old"]);
  });

  it("ne mute pas les entrées sources", () => {
    const builds = [makeBuild()];
    const selectionToAdd = { ...completeSelection };
    const selectionToReplace = { ...completeSelection, videoAntennaId: "" };
    const addResult = addSavedBuilderConfiguration({
      builds: [],
      name: "Copied",
      selection: selectionToAdd,
      generateId: () => "copied",
      now: () => createdAt,
    });
    const replaceResult = replaceSavedBuilderConfigurationSelection({
      builds,
      id: "build-1",
      selection: selectionToReplace,
      now: () => laterUpdatedAt,
    });
    const snapshot = structuredClone(builds);

    renameSavedBuilderConfiguration({
      builds,
      id: "build-1",
      name: "Renamed",
      now: () => laterUpdatedAt,
    });
    selectionToAdd.frameId = "mutated-frame";
    selectionToReplace.videoAntennaId = "mutated-antenna";

    expect(builds).toEqual(snapshot);
    expect(addResult.ok ? addResult.builds[0].selection.frameId : "").toBe(
      completeSelection.frameId,
    );
    expect(replaceResult[0].selection.videoAntennaId).toBe("");
  });
});

describe("duplicateSavedBuilderConfiguration", () => {
  it("duplique une configuration avec un nouvel ID, les dates courantes et le suffixe (copie)", () => {
    const builds = [makeBuild()];
    const result = duplicateSavedBuilderConfiguration({
      builds,
      id: "build-1",
      generateId: () => "build-copy-1",
      now: () => laterUpdatedAt,
    });
    const duplicatedBuilds = expectAddedBuilds(result);
    const duplicate = duplicatedBuilds.find((build) => build.id === "build-copy-1");

    expect(duplicate).toMatchObject({
      id: "build-copy-1",
      name: "Demo build (copie)",
      createdAt: laterUpdatedAt,
      updatedAt: laterUpdatedAt,
    });
    expect(duplicate?.selection).toEqual(completeSelection);
    expect(duplicatedBuilds).toHaveLength(2);
    // The source build must be untouched.
    expect(duplicatedBuilds.find((build) => build.id === "build-1")).toEqual(
      makeBuild(),
    );
  });

  it("ne mute pas la sélection source", () => {
    const builds = [makeBuild()];
    const result = duplicateSavedBuilderConfiguration({
      builds,
      id: "build-1",
      generateId: () => "build-copy-1",
      now: () => laterUpdatedAt,
    });
    const duplicatedBuilds = expectAddedBuilds(result);
    const duplicate = duplicatedBuilds.find((build) => build.id === "build-copy-1");

    if (!duplicate) throw new Error("Expected duplicate build");
    duplicate.selection.frameId = "mutated-frame";

    expect(builds[0].selection.frameId).toBe(completeSelection.frameId);
  });

  it("incrémente le suffixe quand \"(copie)\" est déjà pris", () => {
    const builds = [
      makeBuild(),
      makeBuild({ id: "build-2", name: "Demo build (copie)" }),
    ];
    const result = duplicateSavedBuilderConfiguration({
      builds,
      id: "build-1",
      generateId: () => "build-copy-2",
      now: () => laterUpdatedAt,
    });
    const duplicate = expectAddedBuilds(result).find(
      (build) => build.id === "build-copy-2",
    );

    expect(duplicate?.name).toBe("Demo build (copie 2)");
  });

  it("continue d'incrémenter tant que le nom suivant est aussi pris", () => {
    const builds = [
      makeBuild(),
      makeBuild({ id: "build-2", name: "Demo build (copie)" }),
      makeBuild({ id: "build-3", name: "Demo build (copie 2)" }),
    ];
    const result = duplicateSavedBuilderConfiguration({
      builds,
      id: "build-1",
      generateId: () => "build-copy-3",
      now: () => laterUpdatedAt,
    });
    const duplicate = expectAddedBuilds(result).find(
      (build) => build.id === "build-copy-3",
    );

    expect(duplicate?.name).toBe("Demo build (copie 3)");
  });

  it("refuse de dupliquer un build source introuvable", () => {
    expect(
      duplicateSavedBuilderConfiguration({
        builds: [makeBuild()],
        id: "unknown-id",
        generateId: () => "build-copy-1",
        now: () => laterUpdatedAt,
      }),
    ).toEqual({ ok: false, error: "sourceNotFound" });
  });

  it("refuse de dupliquer au-delà de trente entrées, sans supprimer un autre build", () => {
    const builds = Array.from({ length: 30 }, (_, index) =>
      makeBuild({ id: `build-${index}`, name: `Build ${index}` }),
    );

    const result = duplicateSavedBuilderConfiguration({
      builds,
      id: "build-0",
      generateId: () => "build-copy-1",
      now: () => laterUpdatedAt,
    });

    expect(result).toEqual({
      ok: false,
      error: "limitReached",
    });
    // The original 30 builds must remain intact — no silent eviction.
    expect(builds).toHaveLength(30);
  });
});

describe("saved builder configurations catalog resolution", () => {
  it("résout une configuration entièrement valide", () => {
    const resolved = resolveSavedBuilderConfiguration(makeBuild(), catalogs);

    expect(resolved).toMatchObject({
      sanitizedSelection: completeSelection,
      isPartiallySanitized: false,
      isUnavailable: false,
    });
  });

  it("résout une configuration partiellement périmée", () => {
    const resolved = resolveSavedBuilderConfiguration(
      makeBuild({
        selection: { ...completeSelection, videoAntennaId: "missing-antenna" },
      }),
      catalogs,
    );

    expect(resolved.isPartiallySanitized).toBe(true);
    expect(resolved.isUnavailable).toBe(false);
    expect(resolved.sanitizedSelection.videoAntennaId).toBe("");
  });

  it("résout une configuration entièrement indisponible", () => {
    const resolved = resolveSavedBuilderConfiguration(
      makeBuild({ selection: { ...completeSelection, frameId: "missing-frame" } }),
      catalogs,
    );

    expect(resolved.sanitizedSelection).toEqual(createEmptyBuilderSelectionIds());
    expect(resolved.isUnavailable).toBe(true);
  });

  it("conserve l’entrée originale", () => {
    const build = makeBuild({
      selection: { ...completeSelection, videoAntennaId: "missing-antenna" },
    });
    const snapshot = structuredClone(build);

    resolveSavedBuilderConfiguration(build, catalogs);

    expect(build).toEqual(snapshot);
  });

  it("calcule résultat et progression depuis la sélection assainie", () => {
    const resolved = resolveSavedBuilderConfiguration(
      makeBuild({
        selection: { ...completeSelection, videoAntennaId: "missing-antenna" },
      }),
      catalogs,
    );

    expect(getBuilderSelectionProgress(resolved.sanitizedSelection).selectedCount).toBe(
      8,
    );
    expect(getBuilderResult(resolved.sanitizedSelection, catalogs, testFrenchCompatTranslator).status).toBe(
      "incomplete",
    );
  });

  it("désactive le partage lorsque la sélection assainie est vide", () => {
    const resolved = resolveSavedBuilderConfiguration(
      makeBuild({ selection: { ...completeSelection, frameId: "missing-frame" } }),
      catalogs,
    );

    expect(canShareBuilderSelection(resolved.sanitizedSelection)).toBe(false);
    expect(createBuilderSharePath(resolved.sanitizedSelection)).toBeNull();
  });

  it("conserve une stack retirée connue comme historique lisible", () => {
    const historicalSelection = {
      ...completeSelection,
      fcEscStackId: withdrawnBundleId,
      escId: "",
      flightControllerId: "",
    };
    const resolved = resolveSavedBuilderConfiguration(
      makeBuild({ selection: historicalSelection }),
      catalogs,
    );

    expect(resolved).toMatchObject({
      sanitizedSelection: historicalSelection,
      isPartiallySanitized: false,
      isUnavailable: false,
      withdrawnStack: {
        bundleId: withdrawnBundleId,
        bundleSlug: "withdrawn-review-stack",
        bundleModel: "Stack retirée",
      },
    });
    expect(getBuilderResult(resolved.sanitizedSelection, {
      ...catalogs,
      fcEscStacks: [withdrawnStack],
    }, testFrenchCompatTranslator)).toMatchObject({
      weight: expect.objectContaining({
        totalGrams: expect.any(Number),
      }),
      lines: expect.arrayContaining([
        expect.objectContaining({
          category: "Stack FC + ESC",
          unitPriceCents: null,
          unitWeightGrams: 23,
        }),
      ]),
    });
  });

  it("recharge une stack active avec un prix commercial compté une fois", () => {
    const activeStack = { ...withdrawnStack, priceCents: 9_490, catalogStatus: "active" as const };
    const activeCatalogs = {
      ...catalogs,
      fcEscStacks: [activeStack],
      historicalFcEscStacks: [],
    };
    const selection = {
      ...completeSelection,
      fcEscStackId: withdrawnBundleId,
      escId: "",
      flightControllerId: "",
    };
    const resolved = resolveSavedBuilderConfiguration(
      makeBuild({ selection }),
      activeCatalogs,
    );
    const result = getBuilderResult(
      resolved.sanitizedSelection,
      activeCatalogs,
      testFrenchCompatTranslator,
    );

    expect(resolved.sanitizedSelection).toEqual(selection);
    expect(result.lines.filter((line) => line.category === "Stack FC + ESC")).toEqual([
      expect.objectContaining({
        unitPriceCents: 9_490,
        unitWeightGrams: 23,
      }),
    ]);
  });

  it("rejette des identifiants de bundle réellement inconnus", () => {
    const unknownBundleId = "33333333-3333-4333-8333-333333333333";
    const resolved = resolveSavedBuilderConfiguration(
      makeBuild({
        selection: {
          ...completeSelection,
          escId: `bundle:${unknownBundleId}:esc`,
          flightControllerId: `bundle:${unknownBundleId}:flight-controller`,
        },
      }),
      catalogs,
    );

    expect(resolved.withdrawnStack).toBeNull();
    expect(resolved.sanitizedSelection.escId).toBe("");
    expect(resolved.sanitizedSelection.flightControllerId).toBe("");
  });
});

describe("resolveSavedBuilderConfigurationsForUser", () => {
  // Reproduces the incident: account A saves a build (only ever written to
  // the browser-wide localStorage key, no owner attached), signs out on a
  // shared/borrowed browser, then account B signs in without the cache
  // being cleared — account A's build must never be treated as B's own,
  // otherwise useSyncBuildsToCloud re-uploads it to user_saved_builds
  // under B's user_id (confirmed live with two real accounts before this
  // fix: the same build_id ended up with two different user_id rows).
  it("garde les builds locaux quand aucun propriétaire n'a encore été enregistré (première synchronisation légitime)", () => {
    const storage = new MemoryStorage();
    writeSavedBuilderConfigurations(storage, [makeBuild({ id: "build-anon" })]);

    const result = resolveSavedBuilderConfigurationsForUser({
      storage,
      currentUserId: "user-a",
      catalogs,
    });

    expect(result.wasReset).toBe(false);
    expect(result.builds.map((build) => build.id)).toEqual(["build-anon"]);
    expect(readSavedBuilderConfigurationsOwner(storage)).toBe("user-a");
  });

  it("garde les builds locaux quand le même compte se reconnecte", () => {
    const storage = new MemoryStorage();
    writeSavedBuilderConfigurations(storage, [makeBuild({ id: "build-a" })]);
    writeSavedBuilderConfigurationsOwner(storage, "user-a");

    const result = resolveSavedBuilderConfigurationsForUser({
      storage,
      currentUserId: "user-a",
      catalogs,
    });

    expect(result.wasReset).toBe(false);
    expect(result.builds.map((build) => build.id)).toEqual(["build-a"]);
  });

  it("rejette les builds locaux d'un autre compte au lieu de les traiter comme les siens", () => {
    const storage = new MemoryStorage();
    writeSavedBuilderConfigurations(storage, [
      makeBuild({ id: "build-from-account-a", name: "Account A private build" }),
    ]);
    writeSavedBuilderConfigurationsOwner(storage, "user-a");

    const result = resolveSavedBuilderConfigurationsForUser({
      storage,
      currentUserId: "user-b",
      catalogs,
    });

    expect(result.wasReset).toBe(true);
    expect(result.builds).toEqual([]);
    // La liste locale périmée est bien effacée du storage, pas seulement
    // ignorée dans la valeur renvoyée — sinon un appel ultérieur (l'autre
    // effet qui appelle cette même fonction, voir
    // use-sync-builds-to-cloud.ts) la relirait telle quelle.
    expect(readSavedBuilderConfigurations(storage)).toEqual([]);
    expect(readSavedBuilderConfigurationsOwner(storage)).toBe("user-b");
  });
});
