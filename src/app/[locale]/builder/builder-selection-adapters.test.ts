import { describe, expect, it } from "vitest";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import { getSelectionPageState } from "./builder-selection-adapters";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

// Fixtures minimales mais réalistes, alignées sur celles de
// features/builder/builder-result.test.ts : une chaîne complète de
// composants mutuellement compatibles, pour pouvoir atteindre les pages
// "fpv-camera" et "digital-vtx-system" sans être bloqué par un prérequis
// manquant.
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
    frame_format: "freestyle-x",
    // Motif de montage système vidéo numérique délibérément renseigné ici
    // (contrairement au catalogue réel actuel, où aucune frame ne l'a
    // encore — voir le rapport d'audit) pour pouvoir tester un vrai
    // appariement compatible/incompatible plutôt qu'un missing-data.
    digital_vtx_mount_patterns_mm: ["30.5x30.5"],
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
    esc_weight_grams: 12,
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

// Caméra compatible avec le VTX (système vidéo) ET avec la frame (largeur
// 14mm ∈ camera_widths_mm [14, 19]).
const compatibleFpvCamera = {
  id: "camera-good",
  brand: "ByFPV Demo",
  model: "Camera Good",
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

// Reproduit le cas réel du rapport d'audit (GEPRC Mark5 O4 Pro Wide X +
// Foxeer Razer Mini V2 1200TVL) : système vidéo Analog compatible avec le
// VTX, mais largeur 22mm hors de camera_widths_mm [14, 19] de la frame.
const frameIncompatibleFpvCamera = {
  ...compatibleFpvCamera,
  id: "camera-frame-mismatch",
  model: "Camera Frame Mismatch",
  slug: "camera-frame-mismatch",
  specifications: {
    ...compatibleFpvCamera.specifications,
    camera_width_mm: 22,
  },
};

const compatibleDigitalVtxSystem = {
  id: "digital-vtx-good",
  brand: "DJI",
  model: "O4 Air Unit Pro",
  slug: "digital-vtx-good",
  description: "Demo",
  imageUrl: null,
  priceCents: 18199,
  specifications: {
    system_brand: "DJI",
    system_generation: "O4",
    includes_air_unit: true,
    includes_goggles: false,
    includes_antenna: true,
    max_resolution: "4K/120fps",
    latency_ms: 15,
    weight_grams: 32,
    mount_pattern_mm: "30.5x30.5",
    compatible_goggles: null,
  },
};

// Reproduit le cas confirmé dans l'audit (frame + DJI O4 Air Unit Pro) :
// motif de montage renseigné des deux côtés mais différent.
const frameIncompatibleDigitalVtxSystem = {
  ...compatibleDigitalVtxSystem,
  id: "digital-vtx-mount-mismatch",
  model: "O4 Air Unit Pro (mount mismatch)",
  slug: "digital-vtx-mount-mismatch",
  specifications: {
    ...compatibleDigitalVtxSystem.specifications,
    mount_pattern_mm: "20x20",
  },
};

const catalogs: BuilderCatalogs = {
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
  fpvCameras: [compatibleFpvCamera, frameIncompatibleFpvCamera],
  videoAntennas: [],
  digitalVtxSystems: [compatibleDigitalVtxSystem, frameIncompatibleDigitalVtxSystem],
};

const baseSelection: BuilderSelectionIds = {
  frameId: frame.id,
  propellerId: propeller.id,
  motorId: motor.id,
  batteryId: battery.id,
  fcEscStackId: "",
  escId: esc.id,
  flightControllerId: flightController.id,
  radioReceiverId: radioReceiver.id,
  videoTransmitterId: videoTransmitter.id,
  gpsModuleId: "",
  buzzerId: "",
  fpvCameraId: "",
  videoAntennaId: "",
  digitalVtxSystemId: "",
};

// digital-vtx-system est mutuellement exclusif avec
// video-transmitter/video-antenna (voir resolveDigitalVtxSystemDashboardSlot)
// : sélectionner l'un désactive les autres. Le récepteur radio n'en fait pas
// partie (toujours requis). baseSelection choisit la voie "composants
// séparés" (VTX) pour pouvoir atteindre fpv-camera ; cette variante retire
// le VTX et l'antenne pour pouvoir atteindre digital-vtx-system sans
// déclencher le blocage "standaloneVideoComponentsSelected".
const digitalVtxSelection: BuilderSelectionIds = {
  ...baseSelection,
  videoTransmitterId: "",
  videoAntennaId: "",
};

function optionFor(
  slug: "fpv-camera" | "digital-vtx-system",
  selection: BuilderSelectionIds,
  componentId: string,
) {
  const state = getSelectionPageState({
    slug,
    selection,
    catalogs,
    t: testFrenchCompatTranslator,
  });

  return state.options.find((option) => option.component.id === componentId);
}

describe("getSelectionPageState — digital-vtx-system", () => {
  // Régression : la page affichait auparavant compatibilityStatus:
  // "compatible" pour CHAQUE système vidéo numérique, sans jamais appeler
  // checkFrameDigitalVtxSystemCompatibility — voir l'audit du moteur de
  // compatibilité. Reproduit avec le motif de montage exact du rapport.
  it("affiche compatible quand le motif de montage correspond à la frame", () => {
    const option = optionFor(
      "digital-vtx-system",
      digitalVtxSelection,
      compatibleDigitalVtxSystem.id,
    );

    expect(option?.compatibilityStatus).toBe("compatible");
    expect(option?.isCompatible).toBe(true);
  });

  it("affiche incompatible quand le motif de montage ne correspond pas à la frame (au lieu du faux \"compatible\" précédent)", () => {
    const option = optionFor(
      "digital-vtx-system",
      digitalVtxSelection,
      frameIncompatibleDigitalVtxSystem.id,
    );

    expect(option?.compatibilityStatus).toBe("incompatible");
    expect(option?.isCompatible).toBe(false);
    expect(option?.incompatibilityMessages.length).toBeGreaterThan(0);
  });

  it("retombe sur missing-data (jamais un faux compatible) quand le motif de montage de la frame n'est pas renseigné — cas réel du catalogue actuel", () => {
    const frameWithoutDigitalVtxMount = {
      ...frame,
      specifications: {
        ...frame.specifications,
        digital_vtx_mount_patterns_mm: null,
      },
    };
    const catalogsWithoutDigitalVtxFrameData: BuilderCatalogs = {
      ...catalogs,
      frames: [frameWithoutDigitalVtxMount],
    };
    const state = getSelectionPageState({
      slug: "digital-vtx-system",
      selection: digitalVtxSelection,
      catalogs: catalogsWithoutDigitalVtxFrameData,
      t: testFrenchCompatTranslator,
    });
    const option = state.options.find(
      (candidate) => candidate.component.id === compatibleDigitalVtxSystem.id,
    );

    expect(option?.compatibilityStatus).toBe("missing-data");
    // missing-data reste sélectionnable, ce n'est pas un blocage dur.
    expect(option?.isCompatible).toBe(true);
  });
});

describe("getSelectionPageState — avec un système vidéo numérique sélectionné", () => {
  const withSystem = (system: typeof compatibleDigitalVtxSystem) => ({
    selection: { ...digitalVtxSelection, digitalVtxSystemId: system.id },
    catalogs: { ...catalogs, digitalVtxSystems: [system] },
  });

  it("garde le récepteur radio sélectionnable : il reste requis", () => {
    const state = getSelectionPageState({
      slug: "radio-receiver",
      ...withSystem(compatibleDigitalVtxSystem),
      t: testFrenchCompatTranslator,
    });
    expect(state.isDisabled).toBe(false);
  });

  it("désactive la caméra FPV quand le système l'intègre, avec ce motif", () => {
    const integrated = {
      ...compatibleDigitalVtxSystem,
      specifications: { ...compatibleDigitalVtxSystem.specifications, includes_camera: true },
    };
    const state = getSelectionPageState({
      slug: "fpv-camera",
      ...withSystem(integrated),
      t: testFrenchCompatTranslator,
    });
    expect(state.isDisabled).toBe(true);
    expect(state.message).toContain("intégrée au système vidéo numérique");

    // Intégration inconnue : jamais présentée comme intégrée.
    expect(
      getSelectionPageState({
        slug: "fpv-camera",
        ...withSystem(compatibleDigitalVtxSystem),
        t: testFrenchCompatTranslator,
      }).message ?? "",
    ).not.toContain("intégrée au système vidéo numérique");
  });

  it("désactive toujours l'émetteur vidéo et l'antenne séparés", () => {
    for (const slug of ["video-transmitter", "video-antenna"] as const) {
      expect(
        getSelectionPageState({ slug, ...withSystem(compatibleDigitalVtxSystem), t: testFrenchCompatTranslator })
          .isDisabled,
      ).toBe(true);
    }
  });
});

describe("getSelectionPageState — fpv-camera", () => {
  // Régression : la page ne vérifiait auparavant que le VTX (système
  // vidéo), jamais la largeur de plaque caméra supportée par la frame —
  // voir l'audit du moteur de compatibilité. Reproduit avec le cas exact
  // du rapport (frame + Foxeer Razer Mini V2 1200TVL, 22mm hors plage).
  it("affiche compatible quand le système vidéo ET la largeur de plaque correspondent", () => {
    const option = optionFor("fpv-camera", baseSelection, compatibleFpvCamera.id);

    expect(option?.compatibilityStatus).toBe("compatible");
    expect(option?.isCompatible).toBe(true);
  });

  it("affiche incompatible quand la largeur de plaque ne correspond pas à la frame, même si le VTX matche (au lieu du faux \"compatible\" précédent)", () => {
    const option = optionFor(
      "fpv-camera",
      baseSelection,
      frameIncompatibleFpvCamera.id,
    );

    expect(option?.compatibilityStatus).toBe("incompatible");
    expect(option?.isCompatible).toBe(false);
    expect(option?.incompatibilityMessages.length).toBeGreaterThan(0);
  });
});
