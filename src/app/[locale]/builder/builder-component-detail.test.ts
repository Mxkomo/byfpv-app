import { describe, expect, it } from "vitest";
import {
  applyBuilderSelectionChange,
  type SelectableComponentRouteSlug,
} from "./builder-selection-adapters";
import {
  createBuilderComponentDetailPath,
  formatBuilderComponentSpecificationValue,
  getBuilderComponentDetailSelectionState,
  resolveBuilderComponentDetail,
} from "./builder-component-detail";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const frame = {
  id: "frame-good",
  brand: "ByFPV Demo",
  model: "Frame",
  slug: "frame-good",
  description: "Demo frame",
  imageUrl: null,
  priceCents: 3999,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20"],
    camera_widths_mm: [19],
    frame_weight_grams: 118,
    frame_format: "Freestyle",
    digital_vtx_mount_patterns_mm: null,
  },
};

const specialSlugFrame = {
  ...frame,
  id: "frame-special",
  model: "Frame Special",
  slug: "demo frame é/percent%2Fraw",
};

const doubleDecodedSlugFrame = {
  ...frame,
  id: "frame-double-decoded",
  model: "Frame Double Decoded",
  slug: "demo frame é/percent/raw",
};

const propeller = {
  id: "prop-good",
  brand: "ByFPV Demo",
  model: "Propeller",
  slug: "prop-good",
  description: "Demo propeller",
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

const oversizedPropeller = {
  ...propeller,
  id: "prop-large",
  model: "Large Propeller",
  slug: "prop-large",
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
  description: "Demo motor",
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
  description: "Demo battery",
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
  description: "Demo esc",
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
  description: "Demo fc",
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
  description: "Demo receiver",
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
  description: "Demo vtx",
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
  description: "Demo gps",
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
  description: "Demo buzzer",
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
  description: "Demo camera",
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
  description: "Demo antenna",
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
  frames: [frame, specialSlugFrame, doubleDecodedSlugFrame],
  propellers: [propeller, oversizedPropeller],
  motors: [motor],
  batteries: [battery],
  escs: [esc],
  flightControllers: [flightController],
  fcEscStacks: [],
  historicalFcEscStacks: [],
  radioReceivers: [radioReceiver],
  videoTransmitters: [videoTransmitter],
  gpsModules: [gpsModule],
  buzzers: [buzzer],
  fpvCameras: [fpvCamera],
  videoAntennas: [videoAntenna],
  digitalVtxSystems: [],
} satisfies BuilderCatalogs;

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

function requireDetail(categorySlug: string, componentSlug: string) {
  const detail = resolveBuilderComponentDetail(categorySlug, componentSlug, catalogs);

  if (!detail) {
    throw new Error(`Missing detail for ${categorySlug}/${componentSlug}`);
  }

  return detail;
}

describe("builder component detail routes", () => {
  it("crée le chemin d’une frame", () => {
    expect(createBuilderComponentDetailPath("frame", frame.slug)).toBe(
      "/builder/components/frame/frame-good",
    );
  });

  it("crée le chemin d’un émetteur vidéo", () => {
    expect(createBuilderComponentDetailPath("video-transmitter", videoTransmitter.slug)).toBe(
      "/builder/components/video-transmitter/vtx-good",
    );
  });

  it("encode un slug avec caractères spéciaux", () => {
    const encodedSlug = "demo%20frame%20%C3%A9%2Fpercent%252Fraw";

    expect(createBuilderComponentDetailPath("frame", specialSlugFrame.slug)).toBe(
      `/builder/components/frame/${encodedSlug}`,
    );
    expect(
      resolveBuilderComponentDetail("frame", specialSlugFrame.slug, catalogs)
        ?.componentId,
    ).toBe(specialSlugFrame.id);
    expect(
      resolveBuilderComponentDetail("frame", encodedSlug, catalogs)
        ?.componentId,
    ).toBe(specialSlugFrame.id);
    expect(
      resolveBuilderComponentDetail("frame", encodedSlug, catalogs)
        ?.componentId,
    ).not.toBe(doubleDecodedSlugFrame.id);
  });

  it("renders a bundle member as one complete FC + ESC stack detail", () => {
    const bundleId = "11111111-1111-4111-8111-111111111111";
    const stackEsc = {
      ...esc,
      id: `bundle:${bundleId}:esc`,
      slug: "core-published-stack",
      bundleMembership: {
        bundleId,
        bundleSlug: "core-published-stack",
        bundleBrand: "ByFPV Test Lab",
        bundleModel: "Core Published Stack",
        role: "esc" as const,
        counterpartId: `bundle:${bundleId}:flight-controller`,
        totalWeightGrams: 25,
        priceCents: null,
        market: "FR",
        currency: "EUR",
        catalogStatus: "active" as const,
      },
    };
    const stackFlightController = {
      ...flightController,
      id: `bundle:${bundleId}:flight-controller`,
      slug: "core-published-stack",
      bundleMembership: {
        bundleId,
        bundleSlug: "core-published-stack",
        bundleBrand: "ByFPV Test Lab",
        bundleModel: "Core Published Stack",
        role: "flight-controller" as const,
        counterpartId: `bundle:${bundleId}:esc`,
        totalWeightGrams: 25,
        priceCents: null,
        market: "FR",
        currency: "EUR",
        catalogStatus: "active" as const,
      },
    };
    const detail = resolveBuilderComponentDetail(
      "esc",
      "core-published-stack",
      {
        ...catalogs,
        escs: [stackEsc],
        flightControllers: [stackFlightController],
      },
    );

    expect(detail).toMatchObject({
      categoryLabel: "Stack FC + ESC",
      weightGrams: 25,
      formattedWeight: "25 g",
    });
    expect(detail?.specificationRows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "bundle-total-weight" }),
        expect.objectContaining({ key: "fc-mcu" }),
        expect.objectContaining({ key: "esc-continuous-current" }),
      ]),
    );
  });

  it("refuse une catégorie inconnue", () => {
    expect(createBuilderComponentDetailPath("unknown", frame.slug)).toBeNull();
  });

  it("refuse un slug vide", () => {
    expect(createBuilderComponentDetailPath("frame", "  ")).toBeNull();
  });

  it("produit un chemin déterministe", () => {
    expect(createBuilderComponentDetailPath("motor", motor.slug)).toBe(
      createBuilderComponentDetailPath("motor", motor.slug),
    );
  });
});

describe("builder component detail resolution", () => {
  it("résout une frame valide", () => {
    expect(requireDetail("frame", frame.slug)).toMatchObject({
      categorySlug: "frame",
      categoryLabel: "Frame",
      componentId: frame.id,
      brand: frame.brand,
      model: frame.model,
    });
  });

  it("résout un moteur valide", () => {
    expect(requireDetail("motor", motor.slug)).toMatchObject({
      categorySlug: "motor",
      componentId: motor.id,
      weightGrams: 33,
    });
  });

  it("résout un composant vidéo valide", () => {
    expect(requireDetail("video-transmitter", videoTransmitter.slug)).toMatchObject({
      categorySlug: "video-transmitter",
      categoryLabel: "Émetteur vidéo",
      componentId: videoTransmitter.id,
    });
  });

  it("retourne null pour une catégorie inconnue", () => {
    expect(resolveBuilderComponentDetail("unknown", frame.slug, catalogs)).toBeNull();
  });

  it("retourne null pour un slug inconnu", () => {
    expect(resolveBuilderComponentDetail("frame", "missing", catalogs)).toBeNull();
  });

  it("ne cherche pas dans une autre catégorie", () => {
    expect(resolveBuilderComponentDetail("frame", motor.slug, catalogs)).toBeNull();
  });

  it("ne mute pas l’objet source", () => {
    const snapshot = structuredClone(catalogs);

    resolveBuilderComponentDetail("frame", frame.slug, catalogs);

    expect(catalogs).toEqual(snapshot);
  });

  it("conserve un ordre stable des caractéristiques", () => {
    expect(requireDetail("frame", frame.slug).specificationRows.map((row) => row.key)).toEqual([
      "wheelbase",
      "max-prop-size",
      "motor-mount",
      "stack-mount",
      "camera-widths",
      "format",
      "weight",
    ]);
  });
});

describe("builder component detail formatting", () => {
  it("formate les millimètres", () => {
    expect(requireDetail("frame", frame.slug).specificationRows[0]).toMatchObject({
      labelKey: "wheelbase",
      value: "225 mm",
    });
  });

  it("formate les grammes", () => {
    expect(requireDetail("motor", motor.slug).formattedWeight).toBe("33 g");
  });

  it("formate les pouces", () => {
    expect(requireDetail("propeller", propeller.slug).specificationRows[0]?.value).toBe(
      "5″",
    );
  });

  it("formate les booléens", () => {
    const rows = requireDetail("flight-controller", flightController.slug)
      .specificationRows;

    expect(rows.find((row) => row.key === "osd")?.value).toBe("Oui");
    expect(rows.find((row) => row.key === "barometer")?.value).toBe("Non");
  });

  it("formate les tableaux", () => {
    expect(
      requireDetail("frame", frame.slug).specificationRows.find(
        (row) => row.key === "motor-mount",
      )?.value,
    ).toBe("16x16, 19x19");
  });

  it("omet les valeurs absentes", () => {
    expect(formatBuilderComponentSpecificationValue(null)).toBeNull();
    expect(formatBuilderComponentSpecificationValue(undefined)).toBeNull();
    expect(formatBuilderComponentSpecificationValue("")).toBeNull();
  });

  it("omet la puissance d'entrée et la longueur de câble d'antenne quand elles sont nulles, plutôt que d'afficher 'null'", () => {
    const antennaWithoutOptionalFields = {
      ...videoAntenna,
      specifications: {
        ...videoAntenna.specifications,
        max_input_power_watts: null,
        cable_length_mm: null,
      },
    };
    const detail = resolveBuilderComponentDetail(
      "video-antenna",
      antennaWithoutOptionalFields.slug,
      { ...catalogs, videoAntennas: [antennaWithoutOptionalFields] },
    );

    expect(
      detail?.specificationRows.find((row) => row.key === "max-power"),
    ).toBeUndefined();
    expect(
      detail?.specificationRows.find((row) => row.key === "cable-length"),
    ).toBeUndefined();
  });
});

describe("builder component detail selection state", () => {
  it("résout un composant sélectionnable", () => {
    const state = getBuilderComponentDetailSelectionState({
      detail: requireDetail("frame", frame.slug),
      selection: createEmptyBuilderSelectionIds(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(state.isCompatible).toBe(true);
    expect(state.isDisabled).toBe(false);
    expect(
      state.option !== null &&
        state.isCompatible &&
        !state.isDisabled &&
        !state.isSelected,
    ).toBe(true);
  });

  it("résout un composant déjà sélectionné", () => {
    const state = getBuilderComponentDetailSelectionState({
      detail: requireDetail("frame", frame.slug),
      selection: { ...createEmptyBuilderSelectionIds(), frameId: frame.id },
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(state.isSelected).toBe(true);
  });

  it("résout un composant incompatible avec raisons", () => {
    const state = getBuilderComponentDetailSelectionState({
      detail: requireDetail("propeller", oversizedPropeller.slug),
      selection: { ...createEmptyBuilderSelectionIds(), frameId: frame.id },
      catalogs,
      t: testFrenchCompatTranslator,
    });
    const disabledState = getBuilderComponentDetailSelectionState({
      detail: requireDetail("motor", motor.slug),
      selection: createEmptyBuilderSelectionIds(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(state.isCompatible).toBe(false);
    expect(state.messages.length).toBeGreaterThan(0);
    expect(
      state.option !== null &&
        state.isCompatible &&
        !state.isDisabled &&
        !state.isSelected,
    ).toBe(false);
    expect(disabledState.option).not.toBeNull();
    expect(disabledState.isDisabled).toBe(true);
    expect(
      disabledState.option !== null &&
        disabledState.isCompatible &&
        !disabledState.isDisabled &&
        !disabledState.isSelected,
    ).toBe(false);
  });

  it("résout un composant terminal sélectionnable sans muter la sélection source", () => {
    const selection = { ...completeSelection, videoAntennaId: "" };
    const snapshot = structuredClone(selection);
    const detail = requireDetail("video-antenna", videoAntenna.slug);
    const state = getBuilderComponentDetailSelectionState({
      detail,
      selection,
      catalogs,
      t: testFrenchCompatTranslator,
    });
    const nextSelection = applyBuilderSelectionChange(
      selection,
      detail.categorySlug as SelectableComponentRouteSlug,
      detail.componentId,
    );

    expect(state.isCompatible).toBe(true);
    expect(state.isDisabled).toBe(false);
    expect(
      state.option !== null &&
        state.isCompatible &&
        !state.isDisabled &&
        !state.isSelected,
    ).toBe(true);
    expect(nextSelection.videoAntennaId).toBe(videoAntenna.id);
    expect(selection).toEqual(snapshot);
  });
});
