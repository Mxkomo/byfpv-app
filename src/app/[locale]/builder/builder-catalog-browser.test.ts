import { describe, expect, it } from "vitest";
import {
  applyBuilderSelectionChange,
  type SelectableComponentRouteSlug,
} from "./builder-selection-adapters";
import {
  createBuilderCatalogEntries,
  createBuilderCatalogPath,
  filterBuilderCatalogEntryStates,
  getBuilderCatalogEntryStates,
  normalizeBuilderCatalogSearchText,
  parseBuilderCatalogQuery,
  sortBuilderCatalogEntries,
} from "./builder-catalog-browser";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const frame = {
  id: "frame-good",
  brand: "ByFPV Démo",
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
  priceCents: null,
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
  description: "Analog video transmitter",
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
  frames: [frame],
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

function getEntries() {
  return createBuilderCatalogEntries(catalogs);
}

function getStates(selection: BuilderSelectionIds) {
  return getBuilderCatalogEntryStates({
    entries: getEntries(),
    selection,
    catalogs,
    t: testFrenchCompatTranslator,
  });
}

function getStatesWithMissingEntry(selection: BuilderSelectionIds) {
  const baseEntry = getEntries()[0];

  if (!baseEntry) {
    throw new Error("Missing base catalog entry.");
  }

  const missingEntry = {
    ...baseEntry,
    componentId: "missing-frame",
    componentSlug: "missing-frame",
    model: "Missing Frame",
  };

  return getBuilderCatalogEntryStates({
    entries: [...getEntries(), missingEntry],
    selection,
    catalogs,
    t: testFrenchCompatTranslator,
  });
}

describe("builder catalog entries — prix via offre publique", () => {
  it("utilise le prix catalogue quand aucune offre n'est fournie", () => {
    const entries = createBuilderCatalogEntries(catalogs);
    const motorEntry = entries.find((entry) => entry.componentId === motor.id);

    expect(motorEntry?.priceCents).toBeNull();
  });

  it("utilise le prix de l'offre publique quand le prix catalogue est absent", () => {
    const entries = createBuilderCatalogEntries(catalogs, {
      [`component:${motor.id}`]: {
        id: "offer-motor",
        targetType: "component",
        targetId: motor.id,
        scope: "listing",
        provider: "aliexpress",
        market: "FR",
        currency: "EUR",
        priceCents: 1599,
        originalPriceCents: null,
        shippingPriceCents: null,
        totalPriceCents: null,
        sellerName: null,
        availability: "in-stock",
        affiliateUrlAvailable: true,
        isActive: true,
        updatedAt: "2026-08-06T10:00:00.000Z",
      },
    });
    const motorEntry = entries.find((entry) => entry.componentId === motor.id);

    expect(motorEntry?.priceCents).toBe(1599);
  });

  it("préfère le prix de l'offre publique au prix catalogue quand les deux existent", () => {
    const entries = createBuilderCatalogEntries(catalogs, {
      [`component:${frame.id}`]: {
        id: "offer-frame",
        targetType: "component",
        targetId: frame.id,
        scope: "listing",
        provider: "aliexpress",
        market: "FR",
        currency: "EUR",
        priceCents: 9999,
        originalPriceCents: null,
        shippingPriceCents: null,
        totalPriceCents: null,
        sellerName: null,
        availability: "in-stock",
        affiliateUrlAvailable: true,
        isActive: true,
        updatedAt: "2026-08-06T10:00:00.000Z",
      },
    });
    const frameEntry = entries.find((entry) => entry.componentId === frame.id);

    expect(frameEntry?.priceCents).toBe(9999);
  });
});

describe("builder catalog query parameters", () => {
  it("parse les valeurs par défaut", () => {
    expect(parseBuilderCatalogQuery(new URLSearchParams())).toEqual({
      query: { query: "", category: null, sort: "name-asc", status: "all" },
      isInvalid: false,
    });
  });

  it("parse une URL complète valide", () => {
    expect(
      parseBuilderCatalogQuery(
        new URLSearchParams(
          "q=analog&category=video-transmitter&sort=price-desc&status=compatible",
        ),
      ).query,
    ).toEqual({
      query: "analog",
      category: "video-transmitter",
      sort: "price-desc",
      status: "compatible",
    });
  });

  it("nettoie et limite q", () => {
    const parsed = parseBuilderCatalogQuery(
      new URLSearchParams(`q=${"  abc".padEnd(130, "x")}  `),
    );

    expect(parsed.query.query).toHaveLength(100);
    expect(parsed.query.query.startsWith("abc")).toBe(true);
    expect(parsed.query.query).toBe(parsed.query.query.trim());
    expect(parsed.isInvalid).toBe(true);
  });

  it("réinitialise une catégorie inconnue", () => {
    const parsed = parseBuilderCatalogQuery(
      new URLSearchParams("category=unknown"),
    );

    expect(parsed.query.category).toBeNull();
    expect(parsed.isInvalid).toBe(true);
  });

  it("réinitialise un tri inconnu", () => {
    const parsed = parseBuilderCatalogQuery(new URLSearchParams("sort=unknown"));

    expect(parsed.query.sort).toBe("name-asc");
    expect(parsed.isInvalid).toBe(true);
  });

  it("réinitialise un statut inconnu", () => {
    const parsed = parseBuilderCatalogQuery(
      new URLSearchParams("status=unknown"),
    );
    const unavailable = parseBuilderCatalogQuery(
      new URLSearchParams("status=unavailable"),
    );

    expect(parsed.query.status).toBe("all");
    expect(parsed.isInvalid).toBe(true);
    expect(unavailable.query.status).toBe("all");
    expect(unavailable.isInvalid).toBe(true);
  });

  it("détecte les paramètres dupliqués", () => {
    const parsed = parseBuilderCatalogQuery(
      new URLSearchParams(
        "q=a&q=b&category=frame&category=motor&sort=name-desc&sort=price-asc&status=selected&status=all",
      ),
    );

    expect(parsed).toEqual({
      query: { query: "", category: null, sort: "name-asc", status: "all" },
      isInvalid: true,
    });
  });

  it("crée un chemin canonique et déterministe", () => {
    const query = {
      query: "émetteur analog",
      category: "video-transmitter" as const,
      sort: "weight-desc" as const,
      status: "compatible" as const,
    };

    expect(createBuilderCatalogPath(query)).toBe(
      "/builder/catalog?q=%C3%A9metteur+analog&category=video-transmitter&sort=weight-desc&status=compatible",
    );
    expect(createBuilderCatalogPath(query)).toBe(createBuilderCatalogPath(query));
  });
});

describe("builder catalog search filters and sort", () => {
  it("crée des entrées pour les douze catégories", () => {
    expect(new Set(getEntries().map((entry) => entry.categorySlug)).size).toBe(12);
  });

  it("recherche sans tenir compte de la casse", () => {
    const states = getStates(createEmptyBuilderSelectionIds());
    const visible = filterBuilderCatalogEntryStates(states, {
      query: "FRAME",
      category: null,
      sort: "name-asc",
      status: "all",
    });

    expect(visible.map((state) => state.entry.componentId)).toContain(frame.id);
  });

  it("recherche sans tenir compte des accents", () => {
    const visible = filterBuilderCatalogEntryStates(
      getStates(createEmptyBuilderSelectionIds()),
      {
        query: "emetteur",
        category: null,
        sort: "name-asc",
        status: "all",
      },
    );

    expect(normalizeBuilderCatalogSearchText("Émetteur Démo")).toBe(
      "emetteur demo",
    );
    expect(visible.map((state) => state.entry.categorySlug)).toContain(
      "video-transmitter",
    );
  });

  it("recherche avec plusieurs termes", () => {
    const visible = filterBuilderCatalogEntryStates(
      getStates(createEmptyBuilderSelectionIds()),
      {
        query: "emetteur analog",
        category: null,
        sort: "name-asc",
        status: "all",
      },
    );

    expect(visible.map((state) => state.entry.componentId)).toEqual([
      videoTransmitter.id,
    ]);
  });

  it("filtre par catégorie", () => {
    const visible = filterBuilderCatalogEntryStates(
      getStates(createEmptyBuilderSelectionIds()),
      {
        query: "",
        category: "buzzer",
        sort: "name-asc",
        status: "all",
      },
    );

    expect(visible.map((state) => state.entry.categorySlug)).toEqual(["buzzer"]);
  });

  it("retourne une liste vide sans résultat", () => {
    expect(
      filterBuilderCatalogEntryStates(getStates(createEmptyBuilderSelectionIds()), {
        query: "missing",
        category: null,
        sort: "name-asc",
        status: "all",
      }),
    ).toEqual([]);
  });

  it("trie par nom", () => {
    expect(sortBuilderCatalogEntries(getEntries(), "name-asc")[0]?.model).toBe(
      "Antenna",
    );
  });

  it("place les prix inconnus en dernier", () => {
    const sortedAsc = sortBuilderCatalogEntries(getEntries(), "price-asc");
    const sortedDesc = sortBuilderCatalogEntries(getEntries(), "price-desc");

    expect(sortedAsc.at(-1)?.componentId).toBe(motor.id);
    expect(sortedDesc.at(-1)?.componentId).toBe(motor.id);
  });

  it("place les poids inconnus en dernier", () => {
    const entries = getEntries().map((entry) =>
      entry.componentId === frame.id
        ? { ...entry, weightGrams: null }
        : entry,
    );

    expect(sortBuilderCatalogEntries(entries, "weight-asc").at(-1)?.componentId)
      .toBe(frame.id);
    expect(sortBuilderCatalogEntries(entries, "weight-desc").at(-1)?.componentId)
      .toBe(frame.id);
  });

  it("ne mute pas les entrées sources", () => {
    const entries = getEntries();
    const snapshot = structuredClone(entries);

    sortBuilderCatalogEntries(entries, "price-desc");

    expect(entries).toEqual(snapshot);
  });
});

describe("builder catalog selection state", () => {
  it("résout un composant sélectionnable", () => {
    const state = getStates(createEmptyBuilderSelectionIds()).find(
      (candidate) => candidate.entry.componentId === frame.id,
    );

    expect(state?.canSelect).toBe(true);
  });

  it("résout un composant sélectionné", () => {
    const state = getStates({ ...createEmptyBuilderSelectionIds(), frameId: frame.id })
      .find((candidate) => candidate.entry.componentId === frame.id);

    expect(state?.isSelected).toBe(true);
  });

  it("résout un composant incompatible avec raisons", () => {
    const state = getStates({ ...createEmptyBuilderSelectionIds(), frameId: frame.id })
      .find((candidate) => candidate.entry.componentId === oversizedPropeller.id);

    expect(state?.isCompatible).toBe(false);
    expect(state?.isIncompatible).toBe(true);
    expect(state?.isUnavailable).toBe(false);
    expect(state?.messages.length).toBeGreaterThan(0);
  });

  it("résout défensivement une entrée sans option comme indisponible", () => {
    const state = getStatesWithMissingEntry(createEmptyBuilderSelectionIds()).find(
      (candidate) => candidate.entry.componentId === "missing-frame",
    );

    expect(state?.isUnavailable).toBe(true);
    expect(state?.canSelect).toBe(false);
  });

  it("filtre par état", () => {
    const states = getStates({ ...createEmptyBuilderSelectionIds(), frameId: frame.id });
    const selected = filterBuilderCatalogEntryStates(states, {
      query: "",
      category: null,
      sort: "name-asc",
      status: "selected",
    });
    const compatible = filterBuilderCatalogEntryStates(states, {
      query: "",
      category: null,
      sort: "name-asc",
      status: "compatible",
    });
    const incompatible = filterBuilderCatalogEntryStates(states, {
      query: "",
      category: null,
      sort: "name-asc",
      status: "incompatible",
    });

    expect(selected.map((state) => state.entry.componentId)).toEqual([frame.id]);
    expect(compatible.some((state) => state.entry.componentId === propeller.id))
      .toBe(true);
    expect(
      incompatible.some((state) => state.entry.componentId === oversizedPropeller.id),
    ).toBe(true);
  });

  it("applique une sélection sans muter la sélection source", () => {
    const selection = createEmptyBuilderSelectionIds();
    const snapshot = structuredClone(selection);
    const state = getStates(selection).find(
      (candidate) => candidate.entry.componentId === frame.id,
    );
    const nextSelection = applyBuilderSelectionChange(
      selection,
      (state?.entry.categorySlug ?? "frame") as SelectableComponentRouteSlug,
      state?.entry.componentId ?? "",
    );
    const secondSource = structuredClone(nextSelection);
    const propellerState = getStates(nextSelection).find(
      (candidate) => candidate.entry.componentId === propeller.id,
    );
    const secondSelection = applyBuilderSelectionChange(
      nextSelection,
      (propellerState?.entry.categorySlug ?? "propeller") as SelectableComponentRouteSlug,
      propellerState?.entry.componentId ?? "",
    );

    expect(state?.canSelect).toBe(true);
    expect(nextSelection.frameId).toBe(frame.id);
    expect(propellerState?.canSelect).toBe(true);
    expect(secondSelection.propellerId).toBe(propeller.id);
    expect(selection).toEqual(snapshot);
    expect(nextSelection).toEqual(secondSource);
    expect(completeSelection.frameId).toBe(frame.id);
  });
});
