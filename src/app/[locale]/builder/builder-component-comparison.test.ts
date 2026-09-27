import { describe, expect, it } from "vitest";
import {
  BUILDER_PRODUCT_ROUTE_SLUGS,
  PUBLIC_COMPONENT_ROUTE_SLUGS,
  isBuilderProductRouteSlug,
} from "../../../features/builder/builder-component-routes";
import type { CatalogFcEscStack } from "../../../features/catalog/get-fc-esc-stacks";
import {
  applyBuilderSelectionChange,
  getSelectionPageState,
  type SelectableComponentRouteSlug,
} from "./builder-selection-adapters";
import {
  areBuilderComponentComparisonValuesDifferent,
  createBuilderComparisonDetailPath,
  createBuilderComponentComparisonPath,
  createBuilderComponentComparisonRows,
  parseBuilderComponentComparisonQuery,
  resolveBuilderComponentComparison,
  resolveBuilderComponentComparisonEntryState,
} from "./builder-component-comparison";
import { resolveBuilderComponentDetail } from "./builder-component-detail";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import {
  testEnglishCompatTranslator,
  testFrenchCompatTranslator,
} from "../../../features/compatibility/test-compat-translator";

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

const frameAlt = {
  ...frame,
  id: "frame-alt",
  model: "Frame Alt",
  slug: "frame-alt",
  specifications: {
    ...frame.specifications,
    wheelbase_mm: 180,
    max_prop_size_inches: 4,
    frame_weight_grams: 95,
  },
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

const motorAlt = {
  ...motor,
  id: "motor-alt",
  model: "Motor Alt",
  slug: "motor-alt",
  specifications: {
    ...motor.specifications,
    kv: 2400,
    motor_weight_grams: 31,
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
  priceCents: 2999,
  specifications: {
    camera_type: "FPV camera",
    video_system: "Analog",
    sensor_type: "CMOS",
    aspect_ratio: "4:3",
    video_resolution: "1200TVL",
    frame_rate_fps: 60,
    field_of_view_degrees: 160,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 36,
    camera_format: "Micro",
    camera_width_mm: 19,
    low_light_supported: true,
    camera_weight_grams: 7.5,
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

const coreStack: CatalogFcEscStack = {
  id: "44444444-4444-4444-8444-444444444444",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: "Stack native de comparaison.",
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 25,
  priceCents: 9_490,
  market: "FR",
  catalogStatus: "active",
  flightControllerSpecifications: {
    ...flightController.specifications,
    mcu: "F7",
    mount_pattern_mm: "30.5x30.5",
  },
  escSpecifications: {
    ...esc.specifications,
    continuous_current_amps: 55,
    burst_current_amps: 65,
    mount_pattern_mm: "30.5x30.5",
    esc_weight_grams: 17,
  },
};

const miniStack: CatalogFcEscStack = {
  ...coreStack,
  id: "55555555-5555-4555-8555-555555555555",
  model: "Mini F7 45A Stack",
  slug: "byfpv-test-lab-mini-f7-45a-stack",
  mountPatternMm: "20x20",
  stackHeightMm: 12,
  totalWeightGrams: 22,
  priceCents: 7_990,
  flightControllerSpecifications: {
    ...coreStack.flightControllerSpecifications,
    mount_pattern_mm: "20x20",
  },
  escSpecifications: {
    ...coreStack.escSpecifications,
    continuous_current_amps: 45,
    burst_current_amps: 55,
    mount_pattern_mm: "20x20",
    esc_weight_grams: 14,
  },
};

const invalidCellRangeStack: CatalogFcEscStack = {
  ...coreStack,
  id: "66666666-6666-4666-8666-666666666666",
  model: "Invalid Cell Range Stack",
  slug: "byfpv-test-lab-invalid-cell-range-stack",
  flightControllerSpecifications: {
    ...coreStack.flightControllerSpecifications,
    min_battery_cells: 3,
    max_battery_cells: 4,
  },
  escSpecifications: {
    ...coreStack.escSpecifications,
    min_battery_cells: 5,
    max_battery_cells: 6,
  },
};

const catalogs = {
  frames: [frame, frameAlt],
  propellers: [propeller, oversizedPropeller],
  motors: [motor, motorAlt],
  batteries: [battery],
  escs: [esc],
  flightControllers: [flightController],
  fcEscStacks: [coreStack, miniStack, invalidCellRangeStack],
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
  const detail = resolveBuilderComponentDetail(
    categorySlug,
    componentSlug,
    catalogs,
  );

  if (!detail) {
    throw new Error(`Missing detail for ${categorySlug}/${componentSlug}`);
  }

  return detail;
}

function getComparisonState(
  categorySlug: "frame" | "propeller",
  componentSlug: string,
  selection: BuilderSelectionIds,
) {
  const detail = requireDetail(categorySlug, componentSlug);
  const pageState = getSelectionPageState({
    slug: categorySlug,
    selection,
    catalogs,
    t: testFrenchCompatTranslator,
  });

  return resolveBuilderComponentComparisonEntryState(detail, pageState);
}

describe("builder component comparison query parameters", () => {
  it("reconnaît la stack dans le registre Builder sans l’ajouter aux composants unitaires", () => {
    expect(BUILDER_PRODUCT_ROUTE_SLUGS).toContain("fc-esc-stack");
    expect(isBuilderProductRouteSlug("fc-esc-stack")).toBe(true);
    expect(PUBLIC_COMPONENT_ROUTE_SLUGS).not.toContain("fc-esc-stack");
  });

  it("parse les valeurs par défaut", () => {
    expect(parseBuilderComponentComparisonQuery(new URLSearchParams())).toEqual(
      {
        query: { category: null, componentSlugs: [] },
        isInvalid: false,
      },
    );
  });

  it("parse une catégorie avec deux composants valides", () => {
    expect(
      parseBuilderComponentComparisonQuery(
        new URLSearchParams(
          "category=motor&component=motor-good&component=motor-alt",
        ),
      ),
    ).toEqual({
      query: { category: "motor", componentSlugs: ["motor-good", "motor-alt"] },
      isInvalid: false,
    });
  });

  it("parse et sérialise une comparaison native de stacks", () => {
    const parsed = parseBuilderComponentComparisonQuery(
      new URLSearchParams(
        "category=fc-esc-stack&component=byfpv-test-lab-core-f7-55a-stack&component=byfpv-test-lab-mini-f7-45a-stack",
      ),
    );

    expect(parsed).toEqual({
      query: {
        category: "fc-esc-stack",
        componentSlugs: [coreStack.slug, miniStack.slug],
      },
      isInvalid: false,
    });
    expect(createBuilderComponentComparisonPath(parsed.query)).toBe(
      "/builder/compare?category=fc-esc-stack&component=byfpv-test-lab-core-f7-55a-stack&component=byfpv-test-lab-mini-f7-45a-stack",
    );
  });

  it("préserve l’ordre après sérialisation, rechargement et partage du lien", () => {
    const path = createBuilderComponentComparisonPath({
      category: "fc-esc-stack",
      componentSlugs: [miniStack.slug, coreStack.slug],
    });
    const parsed = parseBuilderComponentComparisonQuery(
      new URL(path, "https://byfpv.invalid").searchParams,
    );

    expect(parsed.query.componentSlugs).toEqual([
      miniStack.slug,
      coreStack.slug,
    ]);
    expect(createBuilderComponentComparisonPath(parsed.query)).toBe(path);
  });

  it("retire une stack sans changer la catégorie de comparaison", () => {
    expect(
      createBuilderComponentComparisonPath({
        category: "fc-esc-stack",
        componentSlugs: [miniStack.slug],
      }),
    ).toBe(
      "/builder/compare?category=fc-esc-stack&component=byfpv-test-lab-mini-f7-45a-stack",
    );
  });

  it("détecte une catégorie dupliquée", () => {
    const parsed = parseBuilderComponentComparisonQuery(
      new URLSearchParams("category=motor&category=frame&component=motor-good"),
    );

    expect(parsed.query.category).toBeNull();
    expect(parsed.query.componentSlugs).toEqual([]);
    expect(parsed.isInvalid).toBe(true);
  });

  it("ignore un composant sans catégorie", () => {
    const parsed = parseBuilderComponentComparisonQuery(
      new URLSearchParams("component=motor-good"),
    );

    expect(parsed.query.componentSlugs).toEqual([]);
    expect(parsed.isInvalid).toBe(true);
  });

  it("ignore les doublons de composants", () => {
    const parsed = parseBuilderComponentComparisonQuery(
      new URLSearchParams(
        "category=motor&component=motor-good&component=motor-good",
      ),
    );
    const aliasResolution = resolveBuilderComponentComparison(
      { category: "motor", componentSlugs: ["motor-good", "motor%2Dgood"] },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(parsed.query.componentSlugs).toEqual(["motor-good"]);
    expect(parsed.isInvalid).toBe(true);
    expect(aliasResolution.details).toHaveLength(1);
    expect(aliasResolution.details[0]?.componentSlug).toBe("motor-good");
    expect(aliasResolution.ignoredComponentSlugs).toContain("motor%2Dgood");
    expect(aliasResolution.isInvalid).toBe(true);
  });

  it("limite aux quatre premiers composants uniques", () => {
    const parsed = parseBuilderComponentComparisonQuery(
      new URLSearchParams(
        "category=motor&component=missing&component=motor-good&component=motor-alt&component=motor-third&component=motor-d",
      ),
    );
    const resolution = resolveBuilderComponentComparison(
      parsed.query,
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(parsed.query.componentSlugs).toEqual([
      "missing",
      "motor-good",
      "motor-alt",
      "motor-third",
    ]);
    expect(parsed.isInvalid).toBe(true);
    expect(resolution.details.map((detail) => detail.componentId)).toEqual([
      motor.id,
      motorAlt.id,
    ]);
    expect(resolution.ignoredComponentSlugs).toEqual([
      "missing",
      "motor-third",
    ]);
  });

  it("réinitialise une catégorie inconnue", () => {
    const parsed = parseBuilderComponentComparisonQuery(
      new URLSearchParams("category=unknown&component=motor-good"),
    );

    expect(parsed.query.category).toBeNull();
    expect(parsed.query.componentSlugs).toEqual([]);
    expect(parsed.isInvalid).toBe(true);
  });

  it("crée un chemin canonique encodé et déterministe", () => {
    const query = {
      category: "motor" as const,
      componentSlugs: ["motor good", "moteur-é"],
    };

    expect(createBuilderComponentComparisonPath(query)).toBe(
      "/builder/compare?category=motor&component=motor+good&component=moteur-%C3%A9",
    );
    expect(
      createBuilderComponentComparisonPath({
        category: "motor",
        componentSlugs: [],
      }),
    ).toBe("/builder/compare");
    expect(
      createBuilderComponentComparisonPath({
        category: "motor",
        componentSlugs: ["", "  "],
      }),
    ).toBe("/builder/compare");
    expect(
      createBuilderComponentComparisonPath({
        category: "motor",
        componentSlugs: [motor.slug],
      }),
    ).toBe("/builder/compare?category=motor&component=motor-good");
    expect(createBuilderComponentComparisonPath(query)).toBe(
      createBuilderComponentComparisonPath(query),
    );
  });
});

describe("builder component comparison resolution and rows", () => {
  it("résout deux composants d’une même catégorie", () => {
    const resolution = resolveBuilderComponentComparison(
      { category: "motor", componentSlugs: [motor.slug, motorAlt.slug] },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(resolution.details.map((detail) => detail.componentId)).toEqual([
      motor.id,
      motorAlt.id,
    ]);
  });

  it("conserve l’ordre demandé", () => {
    const resolution = resolveBuilderComponentComparison(
      { category: "frame", componentSlugs: [frameAlt.slug, frame.slug] },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(resolution.details.map((detail) => detail.componentSlug)).toEqual([
      frameAlt.slug,
      frame.slug,
    ]);
  });

  it("ignore un composant inconnu", () => {
    const resolution = resolveBuilderComponentComparison(
      { category: "motor", componentSlugs: [motor.slug, "missing"] },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(resolution.details.map((detail) => detail.componentId)).toEqual([
      motor.id,
    ]);
    expect(resolution.ignoredComponentSlugs).toEqual(["missing"]);
    expect(
      resolveBuilderComponentComparison(
        { category: "motor", componentSlugs: ["missing"] },
        catalogs,
        testFrenchCompatTranslator, "fr",
      ).ignoredComponentSlugs,
    ).toEqual(["missing"]);
    expect(resolution.isInvalid).toBe(true);
  });

  it("ne cherche pas dans une autre catégorie", () => {
    const resolution = resolveBuilderComponentComparison(
      { category: "frame", componentSlugs: [motor.slug] },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(resolution.details).toEqual([]);
    expect(resolution.ignoredComponentSlugs).toEqual([motor.slug]);
  });

  it("ne mute ni les catalogues ni la requête", () => {
    const query = { category: "frame" as const, componentSlugs: [frame.slug] };
    const querySnapshot = structuredClone(query);
    const catalogSnapshot = structuredClone(catalogs);

    resolveBuilderComponentComparison(
      query,
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(query).toEqual(querySnapshot);
    expect(catalogs).toEqual(catalogSnapshot);
  });

  it("produit l’union stable des caractéristiques", () => {
    const rows = createBuilderComponentComparisonRows(
      [
        requireDetail("frame", frame.slug),
        requireDetail("frame", frameAlt.slug),
      ],
      testFrenchCompatTranslator,
    );

    expect(rows.map((row) => row.key).slice(0, 3)).toEqual([
      "wheelbase",
      "max-prop-size",
      "motor-mount",
    ]);
  });

  it("aligne correctement les valeurs", () => {
    const rows = createBuilderComponentComparisonRows(
      [
        requireDetail("motor", motor.slug),
        requireDetail("motor", motorAlt.slug),
      ],
      testFrenchCompatTranslator,
    );

    expect(rows.find((row) => row.key === "kv")?.values).toEqual([
      "1950 KV",
      "2400 KV",
    ]);
  });

  it("représente une valeur absente par null", () => {
    const detail = requireDetail("frame", frame.slug);
    const sparseDetail = {
      ...detail,
      componentId: "sparse",
      specificationRows: detail.specificationRows.filter(
        (row) => row.key !== "stack-mount",
      ),
    };
    const rows = createBuilderComponentComparisonRows(
      [detail, sparseDetail],
      testFrenchCompatTranslator,
    );

    expect(rows.find((row) => row.key === "stack-mount")?.values).toEqual([
      "20x20",
      null,
    ]);
    expect(areBuilderComponentComparisonValuesDifferent([null, "20x20"])).toBe(
      true,
    );
  });

  it("marque une ligne identique comme non différente", () => {
    const rows = createBuilderComponentComparisonRows(
      [requireDetail("frame", frame.slug), requireDetail("frame", frame.slug)],
      testFrenchCompatTranslator,
    );

    expect(rows.find((row) => row.key === "format")?.isDifferent).toBe(false);
    expect(areBuilderComponentComparisonValuesDifferent([1599, 1599])).toBe(
      false,
    );
    expect(areBuilderComponentComparisonValuesDifferent([33, 33])).toBe(false);
  });

  it("marque une ligne différente comme différente", () => {
    const rows = createBuilderComponentComparisonRows(
      [
        requireDetail("frame", frame.slug),
        requireDetail("frame", frameAlt.slug),
      ],
      testFrenchCompatTranslator,
    );

    expect(rows.find((row) => row.key === "wheelbase")?.isDifferent).toBe(true);
    expect(areBuilderComponentComparisonValuesDifferent([1599, null])).toBe(
      true,
    );
    expect(areBuilderComponentComparisonValuesDifferent([33, 31])).toBe(true);
  });
});

describe("builder component comparison compatibility and selection", () => {
  it("compare une stack comme un bundle commercial natif unique", () => {
    const resolution = resolveBuilderComponentComparison(
      {
        category: "fc-esc-stack",
        componentSlugs: [coreStack.slug, coreStack.slug],
      },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(resolution.details).toHaveLength(1);
    expect(resolution.details[0]).toMatchObject({
      categorySlug: "fc-esc-stack",
      categoryLabel: "Stack FC + ESC",
      priceCents: 9_490,
      weightGrams: 25,
      componentId: coreStack.id,
    });
    expect(resolution.isInvalid).toBe(true);
    expect(createBuilderComparisonDetailPath(resolution.details[0]!)).toBe(
      "/builder/components/fc-esc-stack/byfpv-test-lab-core-f7-55a-stack",
    );
  });

  it("resolves the FC+ESC stack category label per locale instead of always French", () => {
    const resolution = resolveBuilderComponentComparison(
      {
        category: "fc-esc-stack",
        componentSlugs: [coreStack.slug],
      },
      catalogs,
      testEnglishCompatTranslator, "fr",
    );

    expect(resolution.details[0]).toMatchObject({
      categoryLabel: "FC + ESC Stack",
    });
  });

  it("conserve l’ordre, refuse les doublons et assainit une stack inconnue", () => {
    const resolution = resolveBuilderComponentComparison(
      {
        category: "fc-esc-stack",
        componentSlugs: [
          miniStack.slug,
          coreStack.slug,
          miniStack.slug,
          "stack-inconnue",
        ],
      },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(resolution.details.map((detail) => detail.componentSlug)).toEqual([
      miniStack.slug,
      coreStack.slug,
    ]);
    expect(resolution.ignoredComponentSlugs).toEqual(["stack-inconnue"]);
    expect(resolution.isInvalid).toBe(true);
  });

  it("résout les trois scénarios locaux de comparaison avec leurs différences réelles", () => {
    const resolution = resolveBuilderComponentComparison(
      {
        category: "fc-esc-stack",
        componentSlugs: [
          coreStack.slug,
          miniStack.slug,
          invalidCellRangeStack.slug,
        ],
      },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );
    const rows = createBuilderComponentComparisonRows(
      resolution.details,
      testFrenchCompatTranslator,
    );

    expect(resolution.details.map((detail) => detail.model)).toEqual([
      "Core F7 55A Stack",
      "Mini F7 45A Stack",
      "Invalid Cell Range Stack",
    ]);
    expect(rows.find((row) => row.label === "Montage")?.values).toEqual([
      "30.5x30.5",
      "20x20",
      "30.5x30.5",
    ]);
    expect(
      rows.find((row) => row.label === "ESC — Courant continu")?.values,
    ).toEqual(["55 A", "45 A", "55 A"]);
    expect(rows.find((row) => row.label === "Poids total")?.values).toEqual([
      "25 g",
      "22 g",
      "25 g",
    ]);
    expect(
      rows.find((row) => row.label === "Plage de cellules")?.values,
    ).toEqual(["3S–6S", "3S–6S", "Plages FC/ESC incompatibles"]);
  });

  it("ne mélange pas un ESC autonome dans une comparaison de stacks", () => {
    const resolution = resolveBuilderComponentComparison(
      {
        category: "fc-esc-stack",
        componentSlugs: [coreStack.slug, esc.slug],
      },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    expect(resolution.details.map((detail) => detail.componentId)).toEqual([
      coreStack.id,
    ]);
    expect(resolution.ignoredComponentSlugs).toEqual([esc.slug]);
  });

  it("signale et retire de façon contrôlée une stack retirée présente dans une URL historique", () => {
    const withdrawnStack = {
      ...miniStack,
      catalogStatus: "withdrawn" as const,
    };
    const resolution = resolveBuilderComponentComparison(
      {
        category: "fc-esc-stack",
        componentSlugs: [withdrawnStack.slug],
      },
      {
        ...catalogs,
        fcEscStacks: catalogs.fcEscStacks.filter(
          (stack) => stack.id !== withdrawnStack.id,
        ),
        historicalFcEscStacks: [withdrawnStack],
      },
      testFrenchCompatTranslator, "fr",
    );

    expect(resolution.details).toEqual([]);
    expect(resolution.ignoredComponentSlugs).toEqual([withdrawnStack.slug]);
    expect(resolution.isInvalid).toBe(true);
  });

  it("résout un composant sélectionnable", () => {
    const state = getComparisonState(
      "frame",
      frame.slug,
      createEmptyBuilderSelectionIds(),
    );

    expect(state.canSelect).toBe(true);
  });

  it("résout un composant déjà sélectionné", () => {
    const state = getComparisonState("frame", frame.slug, {
      ...createEmptyBuilderSelectionIds(),
      frameId: frame.id,
    });

    expect(state.isSelected).toBe(true);
    expect(state.canSelect).toBe(false);
  });

  it("résout un composant incompatible avec raisons", () => {
    const state = getComparisonState("propeller", oversizedPropeller.slug, {
      ...createEmptyBuilderSelectionIds(),
      frameId: frame.id,
    });

    expect(state.isIncompatible).toBe(true);
    expect(state.messages.length).toBeGreaterThan(0);
  });

  it("résout défensivement une entrée sans option", () => {
    const state = resolveBuilderComponentComparisonEntryState(
      requireDetail("frame", frame.slug),
      undefined,
    );

    expect(state.isUnavailable).toBe(true);
    expect(state.canSelect).toBe(false);
  });

  it("applique une sélection sans muter la source", () => {
    const selection = createEmptyBuilderSelectionIds();
    const snapshot = structuredClone(selection);
    const state = getComparisonState("frame", frame.slug, selection);
    const nextSelection = applyBuilderSelectionChange(
      selection,
      state.entry.categorySlug as SelectableComponentRouteSlug,
      state.entry.componentId,
    );

    expect(state.canSelect).toBe(true);
    expect(nextSelection.frameId).toBe(frame.id);
    expect(selection).toEqual(snapshot);
  });

  it("applique deux changements successifs depuis le résultat précédent", () => {
    const firstSelection = applyBuilderSelectionChange(
      createEmptyBuilderSelectionIds(),
      "frame",
      frame.id,
    );
    const firstSnapshot = structuredClone(firstSelection);
    const secondSelection = applyBuilderSelectionChange(
      firstSelection,
      "frame",
      frameAlt.id,
    );

    expect(firstSelection).toEqual(firstSnapshot);
    expect(secondSelection.frameId).toBe(frameAlt.id);
    expect(completeSelection.frameId).toBe(frame.id);
  });
});
