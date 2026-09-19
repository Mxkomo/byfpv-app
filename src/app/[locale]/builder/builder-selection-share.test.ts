import { describe, expect, it } from "vitest";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  BUILDER_RESULT_PATH,
  BYFPV_BUILDER_SHARE_MAX_PARAM_LENGTH,
  BYFPV_BUILDER_SHARE_QUERY_KEY,
  createBuilderShareParamValue,
  createBuilderSharePath,
  extractBuilderShareSelection as extractBuilderShareSelectionWithCatalogs,
  getBuilderResultPathWithoutShareParam,
  hasInvalidBuilderShareParam as hasInvalidBuilderShareParamWithCatalogs,
  parseBuilderShareParamValue as parseBuilderShareParamValueWithCatalogs,
  resolveBuilderResultSelection,
} from "./builder-selection-share";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";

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

const parseBuilderShareParamValue = (value: string | null) =>
  parseBuilderShareParamValueWithCatalogs(value, catalogs);
const extractBuilderShareSelection = (params: URLSearchParams) =>
  extractBuilderShareSelectionWithCatalogs(params, catalogs);
const hasInvalidBuilderShareParam = (params: URLSearchParams) =>
  hasInvalidBuilderShareParamWithCatalogs(params, catalogs);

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

const localSelection: BuilderSelectionIds = {
  ...createEmptyBuilderSelectionIds(),
  frameId: frame.id,
};

function paramsForSelection(selection: BuilderSelectionIds) {
  const params = new URLSearchParams();
  const payload = createBuilderShareParamValue(selection);

  if (payload) {
    params.set(BYFPV_BUILDER_SHARE_QUERY_KEY, payload);
  }

  return params;
}

describe("builder share payload and URL", () => {
  it("résout une paire V1 avec les catalogues du partage", () => {
    const bundleId = "11111111-1111-4111-8111-111111111111";
    const selection = {
      frameId: frame.id, propellerId: propeller.id, motorId: motor.id, batteryId: battery.id,
      escId: `bundle:${bundleId}:esc`, flightControllerId: `bundle:${bundleId}:flight-controller`,
      radioReceiverId: "", videoTransmitterId: "", gpsModuleId: "", buzzerId: "",
      fpvCameraId: "", videoAntennaId: "",
    };

    expect(parseBuilderShareParamValueWithCatalogs(
      JSON.stringify({ version: 1, selection }),
      { fcEscStacks: [{ id: bundleId } as BuilderCatalogs["fcEscStacks"][number]], historicalFcEscStacks: [] },
    )).toMatchObject({ fcEscStackId: bundleId, escId: "", flightControllerId: "" });
  });

  it("sérialise une sélection complète", () => {
    expect(JSON.parse(createBuilderShareParamValue(completeSelection) ?? "")).toEqual({
      version: 2,
      selection: completeSelection,
    });
  });

  it("parse un payload valide", () => {
    expect(
      parseBuilderShareParamValue(createBuilderShareParamValue(completeSelection)),
    ).toEqual(completeSelection);
  });

  it("produit un chemin relatif canonique", () => {
    const path = createBuilderSharePath(completeSelection);

    expect(path?.startsWith(`${BUILDER_RESULT_PATH}?`)).toBe(true);
    expect(new URLSearchParams(path?.split("?")[1]).has("other")).toBe(false);
  });

  it("produit un résultat déterministe", () => {
    expect(createBuilderSharePath(completeSelection)).toBe(
      createBuilderSharePath(completeSelection),
    );
  });

  it("ne partage pas une sélection vide", () => {
    expect(createBuilderShareParamValue(createEmptyBuilderSelectionIds())).toBeNull();
    expect(createBuilderSharePath(createEmptyBuilderSelectionIds())).toBeNull();
    expect(
      parseBuilderShareParamValue(
        JSON.stringify({
          version: 1,
          selection: createEmptyBuilderSelectionIds(),
        }),
      ),
    ).toBeNull();
  });

  it("refuse une version inconnue", () => {
    expect(
      parseBuilderShareParamValue(
        JSON.stringify({ version: 3, selection: completeSelection }),
      ),
    ).toBeNull();
  });

  it("refuse un payload trop long", () => {
    expect(
      parseBuilderShareParamValue(
        "x".repeat(BYFPV_BUILDER_SHARE_MAX_PARAM_LENGTH + 1),
      ),
    ).toBeNull();
  });

  it("refuse un JSON invalide", () => {
    expect(parseBuilderShareParamValue("{invalid")).toBeNull();
  });

  it("refuse un champ supplémentaire", () => {
    expect(
      parseBuilderShareParamValue(
        JSON.stringify({ version: 1, selection: completeSelection, extra: true }),
      ),
    ).toBeNull();
  });

  it("refuse un ID non textuel", () => {
    expect(
      parseBuilderShareParamValue(
        JSON.stringify({
          version: 1,
          selection: { ...completeSelection, frameId: 42 },
        }),
      ),
    ).toBeNull();
  });
});

describe("builder share extraction and resolution", () => {
  it("utilise la sélection locale sans paramètre partagé", () => {
    expect(
      resolveBuilderResultSelection({
        localSelection,
        searchParams: new URLSearchParams(),
        catalogs,
      }),
    ).toMatchObject({ kind: "local", displayedSelection: localSelection });
  });

  it("extrait un paramètre valide", () => {
    expect(extractBuilderShareSelection(paramsForSelection(completeSelection))).toEqual(
      completeSelection,
    );
  });

  it("détecte un paramètre invalide", () => {
    const params = new URLSearchParams();
    params.set(BYFPV_BUILDER_SHARE_QUERY_KEY, "{invalid");

    expect(hasInvalidBuilderShareParam(params)).toBe(true);
    expect(
      resolveBuilderResultSelection({ localSelection, searchParams: params, catalogs })
        .kind,
    ).toBe("invalid");

    const duplicateParams = paramsForSelection(completeSelection);
    duplicateParams.append(
      BYFPV_BUILDER_SHARE_QUERY_KEY,
      createBuilderShareParamValue(localSelection) ?? "",
    );

    expect(hasInvalidBuilderShareParam(duplicateParams)).toBe(true);
    expect(
      resolveBuilderResultSelection({
        localSelection,
        searchParams: duplicateParams,
        catalogs,
      }),
    ).toMatchObject({
      kind: "invalid",
      displayedSelection: localSelection,
    });
  });

  it("résout une sélection partagée complète valide", () => {
    const resolved = resolveBuilderResultSelection({
      localSelection,
      searchParams: paramsForSelection(completeSelection),
      catalogs,
    });

    expect(resolved.kind).toBe("shared");
    expect(resolved.displayedSelection).toEqual({ ...completeSelection, fcEscStackId: "" });
  });

  it("résout une sélection partagée partielle valide", () => {
    const partialSelection = {
      ...createEmptyBuilderSelectionIds(),
      frameId: frame.id,
    };

    expect(
      resolveBuilderResultSelection({
        localSelection,
        searchParams: paramsForSelection(partialSelection),
        catalogs,
      }).displayedSelection,
    ).toEqual(partialSelection);
  });

  it("assainit une sélection partagée avec frame introuvable", () => {
    const resolved = resolveBuilderResultSelection({
      localSelection,
      searchParams: paramsForSelection({
        ...completeSelection,
        frameId: "missing-frame",
      }),
      catalogs,
    });

    expect(resolved).toMatchObject({
      kind: "invalid",
      displayedSelection: localSelection,
      sharedSelection: null,
    });
  });

  it("détecte un assainissement partiel", () => {
    const resolved = resolveBuilderResultSelection({
      localSelection,
      searchParams: paramsForSelection({
        ...completeSelection,
        videoAntennaId: "missing-antenna",
        digitalVtxSystemId: "",
      }),
      catalogs,
    });

    expect(resolved.kind).toBe("shared");
    expect(resolved.isSanitizedSharedSelection).toBe(true);
    expect(resolved.displayedSelection).toEqual({
      ...completeSelection,
      fcEscStackId: "",
      videoAntennaId: "",
      digitalVtxSystemId: "",
    });
  });

  it("conserve la sélection locale en cas de lien invalide", () => {
    const params = new URLSearchParams();
    params.set(BYFPV_BUILDER_SHARE_QUERY_KEY, "{invalid");

    expect(
      resolveBuilderResultSelection({ localSelection, searchParams: params, catalogs })
        .displayedSelection,
    ).toEqual(localSelection);
  });

  it("donne priorité à la sélection partagée valide pour l'affichage", () => {
    expect(
      resolveBuilderResultSelection({
        localSelection,
        searchParams: paramsForSelection(completeSelection),
        catalogs,
      }).displayedSelection,
    ).toEqual({ ...completeSelection, fcEscStackId: "" });
  });

  it("ne mute ni la sélection locale ni la sélection partagée", () => {
    const localSnapshot = structuredClone(localSelection);
    const sharedSnapshot = structuredClone(completeSelection);

    resolveBuilderResultSelection({
      localSelection,
      searchParams: paramsForSelection(completeSelection),
      catalogs,
    });

    expect(localSelection).toEqual(localSnapshot);
    expect(completeSelection).toEqual(sharedSnapshot);
  });

  it("rouvre une stack retirée connue depuis un lien historique", () => {
    const historicalSelection = {
      ...completeSelection,
      fcEscStackId: withdrawnBundleId,
      escId: "",
      flightControllerId: "",
    };
    const resolved = resolveBuilderResultSelection({
      localSelection,
      searchParams: paramsForSelection(historicalSelection),
      catalogs,
    });

    expect(resolved).toMatchObject({
      kind: "shared",
      displayedSelection: historicalSelection,
      isSanitizedSharedSelection: false,
      withdrawnStack: {
        bundleId: withdrawnBundleId,
        bundleSlug: "withdrawn-review-stack",
      },
    });
  });
});

describe("builder share helpers", () => {
  it("produit une URL canonique sans paramètres étrangers", () => {
    const path = createBuilderSharePath(completeSelection) ?? "";
    const params = new URLSearchParams(path.split("?")[1]);

    expect([...params.keys()]).toEqual([BYFPV_BUILDER_SHARE_QUERY_KEY]);
  });

  it("conserve exactement les douze IDs", () => {
    const path = createBuilderSharePath(completeSelection) ?? "";
    const params = new URLSearchParams(path.split("?")[1]);

    expect(extractBuilderShareSelection(params)).toEqual(completeSelection);
  });

  it("encode les caractères nécessitant un encodage", () => {
    const specialSelection = {
      ...createEmptyBuilderSelectionIds(),
      frameId: "frame with spaces & accents é",
    };
    const path = createBuilderSharePath(specialSelection) ?? "";

    expect(path).toContain("%");
    expect(
      extractBuilderShareSelection(new URLSearchParams(path.split("?")[1])),
    ).toEqual(specialSelection);
  });

  it("retourne à /builder/result sans paramètre partagé", () => {
    expect(getBuilderResultPathWithoutShareParam()).toBe(BUILDER_RESULT_PATH);
  });
});
