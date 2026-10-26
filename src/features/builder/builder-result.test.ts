import { describe, expect, it } from "vitest";
import type { BuilderSelectionIds } from "../../app/[locale]/builder/builder-battery-selection";
import { createEmptyBuilderSelectionIds } from "../../app/[locale]/builder/builder-selection-state";
import { getBuilderDashboardResultCardState } from "../../app/[locale]/builder/builder-dashboard-state";
import type { BuilderCatalogs } from "../../app/[locale]/builder/load-builder-catalogs";
import type { CatalogFcEscStack } from "../catalog/get-fc-esc-stacks";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "./builder-public-market-offer";
import {
  applyBuilderPublicMarketOfferPrices,
  BUILDER_RESULT_QUANTITIES,
  formatBuilderWeight,
  formatBuilderWeightSummary,
  getBuilderResult,
} from "./builder-result";
import {
  formatComponentPrice,
  formatNullableComponentPrice,
} from "./format-component-price";
import { testFrenchCompatTranslator } from "../compatibility/test-compat-translator";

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

const catalogs = {
  frames: [frame],
  propellers: [propeller, incompatiblePropeller],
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

const stackBundleId = "11111111-1111-4111-8111-111111111111";
const stackEsc = {
  ...esc,
  id: `bundle:${stackBundleId}:esc`,
  slug: "byfpv-test-lab-core-f7-55a-stack",
  specifications: {
    ...esc.specifications,
    esc_weight_grams: 16,
  },
  bundleMembership: {
    bundleId: stackBundleId,
    bundleSlug: "byfpv-test-lab-core-f7-55a-stack",
    bundleBrand: "ByFPV Test Lab",
    bundleModel: "Core F7 55A Stack",
    role: "esc" as const,
    counterpartId: `bundle:${stackBundleId}:flight-controller`,
    totalWeightGrams: 25,
    priceCents: 9_490,
    market: "FR",
    currency: "EUR",
    catalogStatus: "active" as const,
  },
};
const stackFlightController = {
  ...flightController,
  id: `bundle:${stackBundleId}:flight-controller`,
  slug: "byfpv-test-lab-core-f7-55a-stack",
  specifications: {
    ...flightController.specifications,
    fc_weight_grams: 8,
  },
  bundleMembership: {
    bundleId: stackBundleId,
    bundleSlug: "byfpv-test-lab-core-f7-55a-stack",
    bundleBrand: "ByFPV Test Lab",
    bundleModel: "Core F7 55A Stack",
    role: "flight-controller" as const,
    counterpartId: `bundle:${stackBundleId}:esc`,
    totalWeightGrams: 25,
    priceCents: 9_490,
    market: "FR",
    currency: "EUR",
    catalogStatus: "active" as const,
  },
};

// Stack native (route `fcEscStackId`), distincte des fixtures
// `stackEsc`/`stackFlightController` ci-dessus qui simulent l'ancienne
// sélection par membres synthétiques `escId`/`flightControllerId` partageant
// un `bundleMembership`. Ici, `escId`/`flightControllerId` restent vides et
// le FC/ESC ne sont connus que via les snapshots `fcEscStack`, exactement
// comme une vraie sélection de stack persistée en localStorage.
const fcEscStack: CatalogFcEscStack = {
  id: "native-stack-good",
  brand: "ByFPV Demo",
  model: "Native Stack",
  slug: "native-stack-good",
  description: "Demo",
  imageUrl: null,
  mountPatternMm: "20x20",
  fcEscConnection: "Soudé",
  stackHeightMm: 22,
  totalWeightGrams: 24,
  priceCents: 9_490,
  market: "FR",
  catalogStatus: "active",
  flightControllerSpecifications: {
    ...flightController.specifications,
    fc_weight_grams: 8,
  },
  escSpecifications: {
    ...esc.specifications,
    esc_weight_grams: 16,
  },
};

const stackSelection: BuilderSelectionIds = {
  ...completeSelection,
  fcEscStackId: fcEscStack.id,
  escId: "",
  flightControllerId: "",
};

const catalogsWithStack: BuilderCatalogs = {
  ...catalogs,
  fcEscStacks: [fcEscStack],
};

function getCompleteResult() {
  return getBuilderResult(completeSelection, catalogs, testFrenchCompatTranslator);
}

function buildOffer(
  overrides: Partial<BuilderPublicMarketOffer> = {},
): BuilderPublicMarketOffer {
  return {
    id: "offer",
    targetType: "component",
    targetId: "target",
    scope: "listing",
    provider: "aliexpress",
    market: "FR",
    currency: "EUR",
    priceCents: 1_000,
    originalPriceCents: null,
    shippingPriceCents: null,
    totalPriceCents: null,
    sellerName: null,
    availability: "in-stock",
    affiliateUrlAvailable: true,
    isActive: true,
    updatedAt: "2026-07-31T10:00:00.000Z",
    ...overrides,
  };
}

describe("builder result completeness", () => {
  it("marque une sélection vide comme incomplète", () => {
    expect(
      getBuilderResult(createEmptyBuilderSelectionIds(), catalogs, testFrenchCompatTranslator).status,
    ).toBe("incomplete");
  });

  it("liste les dix composants requis manquants dans l'ordre du builder (GPS et buzzer sont optionnels)", () => {
    expect(
      getBuilderResult(createEmptyBuilderSelectionIds(), catalogs, testFrenchCompatTranslator)
        .missingComponents,
    ).toEqual([
      "une frame",
      "une hélice",
      "un moteur",
      "une batterie compatible",
      "un ESC compatible",
      "un contrôleur de vol compatible",
      "un récepteur radio compatible",
      "un émetteur vidéo compatible",
      "une caméra FPV compatible",
      "une antenne vidéo compatible",
    ]);
  });

  it("traite un ID introuvable comme un composant manquant", () => {
    const result = getBuilderResult(
      { ...completeSelection, frameId: "missing-frame" },
      catalogs, testFrenchCompatTranslator);

    expect(result.status).toBe("incomplete");
    expect(result.missingComponents).toContain("une frame");
  });

  it("ne déclare jamais une configuration incomplète compatible", () => {
    expect(
      getBuilderResult(createEmptyBuilderSelectionIds(), catalogs, testFrenchCompatTranslator).status,
    ).not.toBe("compatible");
  });

  it("marque une configuration sans GPS ni buzzer comme complète et compatible (composants optionnels)", () => {
    const result = getBuilderResult(
      { ...completeSelection, gpsModuleId: "", buzzerId: "" },
      catalogs, testFrenchCompatTranslator);

    expect(result.status).toBe("compatible");
    expect(result.missingComponents).toEqual([]);
    expect(
      result.compatibilityChecks.map((check) => check.id),
    ).not.toEqual(
      expect.arrayContaining([
        "flight-controller-radio-receiver-video-transmitter-gps-module",
        "battery-buzzer",
      ]),
    );
  });

  it("marque une configuration complète et valide comme compatible", () => {
    expect(getCompleteResult().status).toBe("compatible");
  });

  it("marque une configuration complète avec un échec comme incompatible", () => {
    const result = getBuilderResult(
      { ...completeSelection, propellerId: incompatiblePropeller.id },
      catalogs, testFrenchCompatTranslator);

    expect(result.status).toBe("incompatible");
  });

  it("résout les douze composants sélectionnés", () => {
    // digitalVtxSystem est légitimement undefined ici : ce fixture utilise
    // un émetteur vidéo/antenne/récepteur radio autonomes, pas un système
    // vidéo numérique (les deux sont mutuellement exclusifs).
    const resolvedComponents = getCompleteResult().resolvedComponents;
    const otherComponents = Object.fromEntries(
      Object.entries(resolvedComponents).filter(
        ([key]) => key !== "digitalVtxSystem",
      ),
    );
    expect(Object.values(otherComponents)).not.toContain(undefined);
  });

  it("counts a correlated FC + ESC stack exactly once", () => {
    const result = getBuilderResult(
      {
        ...completeSelection,
        escId: stackEsc.id,
        flightControllerId: stackFlightController.id,
      },
      {
        ...catalogs,
        escs: [stackEsc],
        flightControllers: [stackFlightController],
      }, testFrenchCompatTranslator);
    const stackLines = result.lines.filter(
      (line) => line.componentSlug === stackEsc.slug,
    );

    expect(result.status).toBe("compatible");
    expect(stackLines).toEqual([
      expect.objectContaining({
        category: "Stack FC + ESC",
        quantity: 1,
        unitPriceCents: 9_490,
        subtotalPriceCents: 9_490,
        unitWeightGrams: 25,
        subtotalWeightGrams: 25,
      }),
    ]);
  });

  it("removes the bundle price when one member is replaced by an autonomous ESC", () => {
    const result = getBuilderResult(
      {
        ...completeSelection,
        escId: esc.id,
        flightControllerId: stackFlightController.id,
      },
      {
        ...catalogs,
        escs: [esc, stackEsc],
        flightControllers: [stackFlightController],
      }, testFrenchCompatTranslator);
    const orphanMemberLine = result.lines.find(
      (line) => line.slug === "flight-controller",
    );

    expect(result.lines.some((line) => line.category === "Stack FC + ESC")).toBe(
      false,
    );
    expect(orphanMemberLine).toMatchObject({
      unitPriceCents: null,
      subtotalPriceCents: null,
    });
    expect(
      result.lines.find((line) => line.slug === "esc")?.unitPriceCents,
    ).toBe(esc.priceCents);
  });

  it("does not collapse mismatched or incomplete bundle members", () => {
    const corruptedFlightController = {
      ...stackFlightController,
      bundleMembership: {
        ...stackFlightController.bundleMembership,
        counterpartId: "bundle:other:esc",
      },
    };
    const result = getBuilderResult(
      {
        ...completeSelection,
        escId: stackEsc.id,
        flightControllerId: corruptedFlightController.id,
      },
      {
        ...catalogs,
        escs: [stackEsc],
        flightControllers: [corruptedFlightController],
      }, testFrenchCompatTranslator);
    const fcAndEscLines = result.lines.filter(
      (line) => line.slug === "esc" || line.slug === "flight-controller",
    );

    expect(fcAndEscLines).toHaveLength(2);
    expect(fcAndEscLines.every((line) => line.unitPriceCents === null)).toBe(
      true,
    );
    expect(
      fcAndEscLines.some((line) => line.category === "Stack FC + ESC"),
    ).toBe(false);
  });

  it("expose la carte Résultat incomplète avec son lien", () => {
    const state = getBuilderDashboardResultCardState({
      selection: createEmptyBuilderSelectionIds(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(state).toMatchObject({
      status: "incomplete",
      missingComponentCount: 10,
      href: "/builder/result",
    });
  });

  it("expose la carte Résultat compatible avec son lien", () => {
    const state = getBuilderDashboardResultCardState({
      selection: completeSelection,
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(state.status).toBe("compatible");
    expect(state.href).toBe("/builder/result");
  });

  it("expose la carte Résultat incompatible avec son lien", () => {
    const state = getBuilderDashboardResultCardState({
      selection: { ...completeSelection, propellerId: incompatiblePropeller.id },
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(state.status).toBe("incompatible");
    expect(state.href).toBe("/builder/result");
  });

  it("répercute une offre publique de marché dans le prix total de la carte Résultat", () => {
    const withoutOffers = getBuilderDashboardResultCardState({
      selection: completeSelection,
      catalogs,
      t: testFrenchCompatTranslator,
    });
    const withOffers = getBuilderDashboardResultCardState({
      selection: completeSelection,
      catalogs,
      marketOffers: {
        [createBuilderPublicMarketOfferTargetKey("component", frame.id)]: {
          id: "offer-frame",
          targetType: "component",
          targetId: frame.id,
          scope: "listing",
          provider: "aliexpress",
          market: "FR",
          currency: "EUR",
          priceCents: 1,
          originalPriceCents: null,
          shippingPriceCents: null,
          totalPriceCents: null,
          sellerName: null,
          availability: "in-stock",
          affiliateUrlAvailable: true,
          isActive: true,
          updatedAt: "2026-08-06T10:00:00.000Z",
        },
      },
      t: testFrenchCompatTranslator,
    });

    expect(withOffers.priceCents).not.toBe(withoutOffers.priceCents);
  });

  it("ne plante pas et laisse le prix total à null (libellé traduit côté vue) quand aucune offre n'est disponible", () => {
    expect(() =>
      getBuilderDashboardResultCardState({
        selection: createEmptyBuilderSelectionIds(),
        catalogs,
      t: testFrenchCompatTranslator,
    }),
    ).not.toThrow();
    expect(
      getBuilderDashboardResultCardState({
        selection: createEmptyBuilderSelectionIds(),
        catalogs,
      t: testFrenchCompatTranslator,
    }).priceCents,
    ).toBeNull();
  });

  it("n'exécute aucun contrôle de compatibilité pour une configuration incomplète", () => {
    expect(
      getBuilderResult(createEmptyBuilderSelectionIds(), catalogs, testFrenchCompatTranslator)
        .compatibilityChecks,
    ).toEqual([]);
  });

  it("ne transforme pas Résultat en treizième ligne de composant", () => {
    expect(getCompleteResult().lines).toHaveLength(12);
  });
});

describe("builder result quantities, prices and weights", () => {
  it("applique une offre listing-level au total informatif, pas au total exact", () => {
    const base = getCompleteResult();
    const motorIndex = base.lines.findIndex((line) => line.slug === "motor");
    const result = applyBuilderPublicMarketOfferPrices({
      result: base,
      offers: base.lines.map((_, index) =>
        index === motorIndex
          ? buildOffer({
              id: "listing-offer",
              targetId: "motor-good",
              scope: "listing",
              priceCents: 2_579,
              packUnitCount: 1,
            })
          : null,
      ),
    });

    expect(result.lines[motorIndex]).toMatchObject({
      unitPriceCents: 2_579,
      subtotalPriceCents: 10_316,
      priceSource: "listing",
    });
    expect(result.price.isExact).toBe(false);
    expect(result.price.exactSubtotalCents).toBe(0);
    expect(result.price.listingSubtotalCents).toBe(
      base.price.knownSubtotalCents - 6_396 + 10_316,
    );
    expect(result.price.totalCents).toBe(
      base.price.knownSubtotalCents - 6_396 + 10_316,
    );
  });

  it("utilise une vraie offre variant-level dans le total exact", () => {
    const base = getCompleteResult();
    const motorIndex = base.lines.findIndex((line) => line.slug === "motor");
    const result = applyBuilderPublicMarketOfferPrices({
      result: base,
      offers: base.lines.map((_, index) =>
        index === motorIndex
          ? buildOffer({
              id: "variant-offer",
              targetId: "motor-good",
              scope: "variant",
              priceCents: 2_000,
              packUnitCount: 1,
            })
          : null,
      ),
    });

    expect(result.lines[motorIndex]).toMatchObject({
      unitPriceCents: 2_000,
      subtotalPriceCents: 8_000,
      priceSource: "exact",
    });
    expect(result.price.totalCents).toBe(
      base.price.knownSubtotalCents - 6_396 + 8_000,
    );
  });

  it("marque le total comme exact quand toutes les lignes sont au prix exact variant-level", () => {
    const base = getCompleteResult();
    const result = applyBuilderPublicMarketOfferPrices({
      result: base,
      offers: base.lines.map((line) =>
        buildOffer({
          targetId: line.componentSlug,
          scope: "variant",
          priceCents: line.unitPriceCents ?? 0,
        }),
      ),
    });

    expect(result.price.isExact).toBe(true);
    expect(result.price.listingSubtotalCents).toBe(0);
  });

  it("build complet avec prix d’annonce : total informatif couvrant tous les composants", () => {
    const base = getCompleteResult();
    const result = applyBuilderPublicMarketOfferPrices({
      result: base,
      offers: base.lines.map((line) =>
        buildOffer({
          targetId: line.componentSlug,
          scope: "listing",
          priceCents: line.unitPriceCents ?? 0,
          // Propellers and motors sold one by one here: same total as the
          // catalog's per-unit prices.
          packUnitCount: line.quantity > 1 ? 1 : null,
        }),
      ),
    });

    expect(result.price.isExact).toBe(false);
    expect(result.price.unavailableCategories).toEqual([]);
    expect(result.price.totalCents).toBe(base.price.totalCents);
    expect(result.lines.every((line) => line.priceSource === "listing")).toBe(
      true,
    );
  });

  it("build avec un composant sans offre : exclu du total, listé explicitement", () => {
    const catalogsWithoutMotorPrice = {
      ...catalogs,
      motors: [{ ...motor, priceCents: null }],
    };
    const result = getBuilderResult(completeSelection, catalogsWithoutMotorPrice, testFrenchCompatTranslator);
    const motorLine = result.lines.find((line) => line.slug === "motor");

    expect(motorLine).toMatchObject({
      unitPriceCents: null,
      subtotalPriceCents: null,
      priceSource: "unavailable",
    });
    expect(result.price.unavailableCategories).toEqual(["Moteur"]);
    expect(result.price.totalCents).toBe(34382 - 6396);
    expect(result.price.totalCents).not.toBeNull();
  });

  it("build avec quantités multiples : le prix d’annonce est multiplié par la quantité", () => {
    const base = getCompleteResult();
    const propellerIndex = base.lines.findIndex(
      (line) => line.slug === "propeller",
    );
    const result = applyBuilderPublicMarketOfferPrices({
      result: base,
      offers: base.lines.map((_, index) =>
        index === propellerIndex
          ? buildOffer({ scope: "listing", priceCents: 300, packUnitCount: 1 })
          : null,
      ),
    });

    expect(result.lines[propellerIndex]).toMatchObject({
      quantity: 4,
      unitPriceCents: 300,
      subtotalPriceCents: 1_200,
      priceSource: "listing",
    });
  });

  it("hélices vendues par lot : prix du lot × nombre de lots, jamais × 4", () => {
    const base = getCompleteResult();
    const propellerIndex = base.lines.findIndex(
      (line) => line.slug === "propeller",
    );
    const priceWith = (packUnitCount: number | null) =>
      applyBuilderPublicMarketOfferPrices({
        result: base,
        offers: base.lines.map((_, index) =>
          index === propellerIndex
            ? buildOffer({ scope: "listing", priceCents: 300, packUnitCount })
            : null,
        ),
      });

    // "2 paires": the quad's 4 propellers are one lot.
    expect(priceWith(4).lines[propellerIndex]).toMatchObject({
      quantity: 4,
      unitPriceCents: 300,
      subtotalPriceCents: 300,
      purchase: { kind: "packs", packUnitCount: 4, packCount: 1 },
    });
    // "1 paire": two lots.
    expect(priceWith(2).lines[propellerIndex]).toMatchObject({
      subtotalPriceCents: 600,
      purchase: { kind: "packs", packUnitCount: 2, packCount: 2 },
    });
    // "10 paires": one lot covers the build (and spares).
    expect(priceWith(20).lines[propellerIndex]).toMatchObject({
      subtotalPriceCents: 300,
      purchase: { kind: "packs", packUnitCount: 20, packCount: 1 },
    });
  });

  it("lot au contenu inconnu : prix du lot affiché, exclu du total", () => {
    const base = getCompleteResult();
    const propellerIndex = base.lines.findIndex(
      (line) => line.slug === "propeller",
    );
    const result = applyBuilderPublicMarketOfferPrices({
      result: base,
      offers: base.lines.map((_, index) =>
        index === propellerIndex
          ? buildOffer({ scope: "listing", priceCents: 300, packUnitCount: null })
          : null,
      ),
    });

    expect(result.lines[propellerIndex]).toMatchObject({
      unitPriceCents: null,
      subtotalPriceCents: null,
      priceSource: "unverified-pack",
      purchase: { kind: "unverified-pack", lotPriceCents: 300 },
    });
    expect(result.price.unavailableCategories).toContain("Hélice");
    expect(result.price.totalCents).toBe(
      base.price.knownSubtotalCents -
        (base.lines[propellerIndex]?.subtotalPriceCents ?? 0),
    );
  });

  it("une pièce achetée à l'unité ignore le contenu de lot", () => {
    const base = getCompleteResult();
    const frameIndex = base.lines.findIndex((line) => line.slug === "frame");
    const result = applyBuilderPublicMarketOfferPrices({
      result: base,
      offers: base.lines.map((_, index) =>
        index === frameIndex
          ? buildOffer({ scope: "listing", priceCents: 5_000, packUnitCount: null })
          : null,
      ),
    });

    expect(result.lines[frameIndex]).toMatchObject({
      subtotalPriceCents: 5_000,
      priceSource: "listing",
    });
    expect(result.lines[frameIndex]?.purchase).toBeUndefined();
  });

  it("build avec poids partiellement manquant : message explicite plutôt qu’un total silencieux", () => {
    const catalogsWithoutMotorWeight = {
      ...catalogs,
      motors: [{ ...motor, specifications: { ...motor.specifications, motor_weight_grams: null as unknown as number } }],
    };
    const result = getBuilderResult(completeSelection, catalogsWithoutMotorWeight, testFrenchCompatTranslator);

    expect(result.weight.totalGrams).toBeNull();
    expect(result.weight.unknownWeightCategories).toEqual(["Moteur"]);
    expect(formatBuilderWeightSummary(result.weight)).toBe(
      `Poids partiel — certains composants non renseignés (${formatBuilderWeight(result.weight.knownSubtotalGrams)} connus)`,
    );
    expect(formatBuilderWeightSummary(result.weight)).not.toBe("Poids inconnu");
  });

  it("déclare les quantités du quadricoptère", () => {
    expect(BUILDER_RESULT_QUANTITIES).toMatchObject({
      propeller: 4,
      motor: 4,
      frame: 1,
      battery: 1,
    });
  });

  it("produit douze lignes détaillées complètes", () => {
    expect(getCompleteResult().lines).toHaveLength(12);
  });

  it("utilise quatre hélices", () => {
    expect(
      getCompleteResult().lines.find((line) => line.slug === "propeller")
        ?.quantity,
    ).toBe(4);
  });

  it("utilise quatre moteurs", () => {
    expect(
      getCompleteResult().lines.find((line) => line.slug === "motor")
        ?.quantity,
    ).toBe(4);
  });

  it("utilise un exemplaire pour les dix autres catégories", () => {
    expect(
      getCompleteResult()
        .lines.filter(
          (line) => line.slug !== "propeller" && line.slug !== "motor",
        )
        .every((line) => line.quantity === 1),
    ).toBe(true);
  });

  it("conserve la catégorie, la marque et le modèle dans les lignes", () => {
    expect(getCompleteResult().lines[0]).toMatchObject({
      category: "Frame",
      brand: "ByFPV Demo",
      model: "Frame",
    });
  });

  it("calcule le sous-total prix des hélices", () => {
    const line = getCompleteResult().lines.find(
      (candidate) => candidate.slug === "propeller",
    );

    expect(line?.subtotalPriceCents).toBe(1796);
  });

  it("calcule le sous-total prix des moteurs", () => {
    const line = getCompleteResult().lines.find(
      (candidate) => candidate.slug === "motor",
    );

    expect(line?.subtotalPriceCents).toBe(6396);
  });

  it("calcule le prix total lorsque tous les prix sont connus", () => {
    expect(getCompleteResult().price.totalCents).toBe(34382);
  });

  it("conserve le sous-total connu identique au total quand aucun prix ne manque", () => {
    expect(getCompleteResult().price.knownSubtotalCents).toBe(34382);
  });

  it("calcule le poids total du quadricoptère", () => {
    expect(getCompleteResult().weight.totalGrams).toBeCloseTo(493);
  });

  it("calcule le sous-total poids des hélices", () => {
    const line = getCompleteResult().lines.find(
      (candidate) => candidate.slug === "propeller",
    );

    expect(line?.subtotalWeightGrams).toBeCloseTo(19.2);
  });
});

const canonicalChecks = [
  ["frame-propeller", "Frame - Hélice"],
  ["frame-motor", "Frame - Moteur"],
  ["frame-fpv-camera", "Frame - Caméra FPV"],
  ["motor-propeller", "Moteur - Hélice"],
  ["motor-battery", "Moteur - Batterie"],
  ["battery-esc", "Batterie - ESC"],
  ["battery-flight-controller", "Batterie - Contrôleur de vol"],
  ["esc-flight-controller", "ESC - Contrôleur de vol"],
  ["flight-controller-radio-receiver", "Contrôleur de vol - Récepteur radio"],
  ["battery-video-transmitter", "Batterie - Émetteur vidéo"],
  [
    "flight-controller-radio-receiver-video-transmitter",
    "Contrôleur de vol - Récepteur radio - Émetteur vidéo",
  ],
  [
    "flight-controller-radio-receiver-video-transmitter-gps-module",
    "Contrôleur de vol - Récepteur radio - Émetteur vidéo - Module GPS",
  ],
  ["video-transmitter-fpv-camera", "Émetteur vidéo - Caméra FPV"],
  ["video-transmitter-video-antenna", "Émetteur vidéo - Antenne vidéo"],
] as const;

describe("builder result compatibility checks", () => {
  it.each(canonicalChecks)(
    "expose le contrôle canonique %s",
    (id, label) => {
      const check = getCompleteResult().compatibilityChecks.find(
        (candidate) => candidate.id === id,
      );

      expect(check).toMatchObject({
        id,
        label,
        compatible: true,
        reasons: [],
      });
    },
  );

  it("expose les raisons d'un contrôle incompatible", () => {
    const result = getBuilderResult(
      { ...completeSelection, propellerId: incompatiblePropeller.id },
      catalogs, testFrenchCompatTranslator);
    const check = result.compatibilityChecks.find(
      (candidate) => candidate.id === "frame-propeller",
    );

    expect(check?.compatible).toBe(false);
    expect(check?.reasons.length).toBeGreaterThan(0);
  });

  it("n'ajoute pas les contrôles directs FC-VTX ou FC-GPS", () => {
    expect(getCompleteResult().compatibilityChecks.map((check) => check.id)).not
      .toEqual(
        expect.arrayContaining([
          "flight-controller-video-transmitter",
          "flight-controller-gps-module",
        ]),
      );
  });

  it("n'ajoute jamais le contrôle batterie-buzzer, même avec un buzzer sélectionné", () => {
    // Voir l'audit du 2026-09-18 : plus de vérification batterie↔buzzer
    // (tous les buzzers réels sont alimentés par le rail 5V du FC, jamais
    // par le nombre de cellules de la batterie principale) — ce test
    // complète celui ci-dessus ("sans GPS ni buzzer") en confirmant que le
    // contrôle n'apparaît pas non plus quand un buzzer EST sélectionné
    // (completeSelection, utilisé par getCompleteResult, en inclut un).
    expect(
      getCompleteResult().compatibilityChecks.map((check) => check.id),
    ).not.toContain("battery-buzzer");
  });
});

describe("builder result compatibility checks — build avec stack FC+ESC native", () => {
  const independentCheckIds = [
    "frame-propeller",
    "frame-motor",
    "frame-fpv-camera",
    "motor-propeller",
    "motor-battery",
    "esc-flight-controller",
    "flight-controller-radio-receiver",
    "battery-video-transmitter",
    "flight-controller-radio-receiver-video-transmitter",
    "flight-controller-radio-receiver-video-transmitter-gps-module",
    "video-transmitter-fpv-camera",
    "video-transmitter-video-antenna",
  ];

  it("agrège toutes les vérifications indépendantes du FC/ESC, pas seulement le contrôle batterie-stack", () => {
    const result = getBuilderResult(stackSelection, catalogsWithStack, testFrenchCompatTranslator);
    const ids = result.compatibilityChecks.map((check) => check.id);

    expect(ids).toEqual(expect.arrayContaining(independentCheckIds));
    expect(ids).toContain("battery-fc-esc-stack");
    expect(result.compatibilityChecks).toHaveLength(
      independentCheckIds.length + 1,
    );
  });

  it("ne duplique pas la vérification batterie × FC/ESC en checks séparés", () => {
    const ids = getBuilderResult(
      stackSelection,
      catalogsWithStack, testFrenchCompatTranslator).compatibilityChecks.map((check) => check.id);

    expect(ids).not.toContain("battery-esc");
    expect(ids).not.toContain("battery-flight-controller");
  });

  it("marque le build compatible quand la stack et le reste de la sélection le sont", () => {
    expect(getBuilderResult(stackSelection, catalogsWithStack, testFrenchCompatTranslator).status).toBe(
      "compatible",
    );
  });

  it("détecte une incompatibilité indépendante de la stack (frame-hélice) au lieu de l'ignorer", () => {
    const result = getBuilderResult(
      { ...stackSelection, propellerId: incompatiblePropeller.id },
      catalogsWithStack, testFrenchCompatTranslator);
    const framePropellerCheck = result.compatibilityChecks.find(
      (check) => check.id === "frame-propeller",
    );

    expect(framePropellerCheck?.compatible).toBe(false);
    expect(result.status).toBe("incompatible");
  });

  it("vérifie ESC-FC de la stack via les specs snapshotées, pas les entrées catalogue autonomes", () => {
    const mismatchedStack: CatalogFcEscStack = {
      ...fcEscStack,
      flightControllerSpecifications: {
        ...fcEscStack.flightControllerSpecifications,
        mount_pattern_mm: "30.5x30.5",
      },
    };
    const result = getBuilderResult(stackSelection, {
      ...catalogsWithStack,
      fcEscStacks: [mismatchedStack],
    }, testFrenchCompatTranslator);
    const escFlightControllerCheck = result.compatibilityChecks.find(
      (check) => check.id === "esc-flight-controller",
    );

    expect(escFlightControllerCheck?.compatible).toBe(false);
    expect(result.status).toBe("incompatible");
  });
});

describe("builder result nulls, formatting, order and purity", () => {
  it("exclut le composant sans prix du total plutôt que d'annuler tout le total", () => {
    const catalogsWithUnknownPropellerPrice = {
      ...catalogs,
      propellers: [{ ...propeller, priceCents: null }],
    };

    expect(
      getBuilderResult(completeSelection, catalogsWithUnknownPropellerPrice, testFrenchCompatTranslator)
        .price.totalCents,
    ).toBe(32586);
  });

  it("conserve le sous-total des prix connus quand un prix est inconnu", () => {
    const catalogsWithUnknownPropellerPrice = {
      ...catalogs,
      propellers: [{ ...propeller, priceCents: null }],
    };

    expect(
      getBuilderResult(completeSelection, catalogsWithUnknownPropellerPrice, testFrenchCompatTranslator)
        .price.knownSubtotalCents,
    ).toBe(32586);
  });

  it("liste les catégories sans offre, exclues explicitement du total", () => {
    const catalogsWithUnknownPropellerPrice = {
      ...catalogs,
      propellers: [{ ...propeller, priceCents: null }],
    };

    expect(
      getBuilderResult(completeSelection, catalogsWithUnknownPropellerPrice, testFrenchCompatTranslator)
        .price.unavailableCategories,
    ).toEqual(["Hélice"]);
  });

  it("retourne un total null seulement quand aucun composant n'a de prix", () => {
    const catalogsAllUnpriced = {
      ...catalogs,
      frames: [{ ...frame, priceCents: null }],
      propellers: [{ ...propeller, priceCents: null }],
      motors: [{ ...motor, priceCents: null }],
      batteries: [{ ...battery, priceCents: null }],
      escs: [{ ...esc, priceCents: null }],
      flightControllers: [{ ...flightController, priceCents: null }],
      radioReceivers: [{ ...radioReceiver, priceCents: null }],
      videoTransmitters: [{ ...videoTransmitter, priceCents: null }],
      gpsModules: [{ ...gpsModule, priceCents: null }],
      buzzers: [{ ...buzzer, priceCents: null }],
      fpvCameras: [{ ...fpvCamera, priceCents: null }],
      videoAntennas: [{ ...videoAntenna, priceCents: null }],
    };

    expect(
      getBuilderResult(completeSelection, catalogsAllUnpriced, testFrenchCompatTranslator).price
        .totalCents,
    ).toBeNull();
  });

  it("formate un prix inconnu avec le libellé traduit fourni, sans le convertir en zéro", () => {
    expect(formatNullableComponentPrice(null, "Unknown price", "en")).toBe("Unknown price");
    expect(formatNullableComponentPrice(0, "Unknown price", "en")).toBe(formatComponentPrice(0, "en"));
  });

  it("formate les montants selon la langue de la page, sans changer la devise", () => {
    // fr-FR sépare milliers et devise par une espace insécable (U+00A0 ou
    // U+202F selon la version d'ICU).
    expect(formatComponentPrice(38469, "fr")).toMatch(/^384,69[\u00a0\u202f]€$/);
    expect(formatComponentPrice(38469, "en")).toBe("€384.69");
    expect(formatComponentPrice(123456, "en")).toBe("€1,234.56");
    expect(formatComponentPrice(123456, "fr")).toMatch(
      /^1[\u00a0\u202f]234,56[\u00a0\u202f]€$/,
    );
  });

  it("retombe sur le format français pour une langue inconnue", () => {
    expect(formatComponentPrice(38469, "de")).toBe(formatComponentPrice(38469, "fr"));
  });

  it("formate les petits poids en grammes", () => {
    expect(formatBuilderWeight(493)).toBe("493 g");
  });

  it("formate les poids à partir de 1000 g en kilogrammes", () => {
    expect(formatBuilderWeight(1500)).toBe("1.50 kg");
  });

  it("conserve l'ordre des lignes du builder", () => {
    expect(getCompleteResult().lines.map((line) => line.slug)).toEqual([
      "frame",
      "propeller",
      "motor",
      "battery",
      "esc",
      "flight-controller",
      "radio-receiver",
      "video-transmitter",
      "gps-module",
      "buzzer",
      "fpv-camera",
      "video-antenna",
    ]);
  });

  it("ne mute ni la sélection ni les catalogues", () => {
    const selectionSnapshot = structuredClone(completeSelection);
    const catalogsSnapshot = structuredClone(catalogs);

    getCompleteResult();

    expect(completeSelection).toEqual(selectionSnapshot);
    expect(catalogs).toEqual(catalogsSnapshot);
  });
});

describe("système vidéo numérique : ce qu'il remplace, ce qu'il ne remplace pas", () => {
  const digitalVtxSystem = {
    id: "digital-o4",
    brand: "DJI",
    model: "O4 Air Unit Pro",
    slug: "dji-o4-air-unit-pro",
    description: null,
    imageUrl: null,
    priceCents: 16_799,
    specifications: {
      system_brand: "DJI",
      system_generation: "O4",
      includes_air_unit: true,
      includes_goggles: false,
      includes_antenna: true,
      // DJI : « Unité aérienne (module caméra inclus) ».
      includes_camera: true,
      max_resolution: "4K/120fps",
      latency_ms: 15,
      weight_grams: 32,
      mount_pattern_mm: null,
      compatible_goggles: null,
    },
  };
  const digitalCatalogs = { ...catalogs, digitalVtxSystems: [digitalVtxSystem] };
  const digitalSelection = (overrides: Partial<BuilderSelectionIds> = {}) => ({
    ...completeSelection,
    videoTransmitterId: "",
    videoAntennaId: "",
    fpvCameraId: "",
    digitalVtxSystemId: digitalVtxSystem.id,
    ...overrides,
  });

  it("caméra intégrée : le build est complet sans caméra FPV séparée", () => {
    const result = getBuilderResult(digitalSelection(), digitalCatalogs, testFrenchCompatTranslator);

    expect(result.status).not.toBe("incomplete");
    expect(result.missingComponentSlugs).toEqual([]);
    expect(result.lines.map((line) => line.slug)).not.toContain("fpv-camera");
    expect(result.compatibilityChecks.map((check) => check.id)).not.toContain("frame-fpv-camera");
  });

  it("le récepteur radio reste toujours requis, et vérifié avec le contrôleur de vol", () => {
    const withoutReceiver = getBuilderResult(
      digitalSelection({ radioReceiverId: "" }),
      digitalCatalogs,
      testFrenchCompatTranslator,
    );
    expect(withoutReceiver.status).toBe("incomplete");
    expect(withoutReceiver.missingComponentSlugs).toEqual(["radio-receiver"]);

    const withReceiver = getBuilderResult(digitalSelection(), digitalCatalogs, testFrenchCompatTranslator);
    expect(withReceiver.lines.map((line) => line.slug)).toContain("radio-receiver");
    expect(withReceiver.compatibilityChecks.map((check) => check.id)).toContain(
      "flight-controller-radio-receiver",
    );
  });

  it("caméra intégrée inconnue : la caméra FPV reste requise, jamais supposée", () => {
    for (const includes_camera of [null, undefined]) {
      const unknownCatalogs = {
        ...catalogs,
        digitalVtxSystems: [
          { ...digitalVtxSystem, specifications: { ...digitalVtxSystem.specifications, includes_camera } },
        ],
      };
      const result = getBuilderResult(digitalSelection(), unknownCatalogs, testFrenchCompatTranslator);
      expect(result.status).toBe("incomplete");
      expect(result.missingComponentSlugs).toEqual(["fpv-camera"]);
    }
  });

  it("émetteur vidéo et antenne séparés restent remplacés", () => {
    const result = getBuilderResult(
      digitalSelection({ videoTransmitterId: videoTransmitter.id, videoAntennaId: videoAntenna.id }),
      digitalCatalogs,
      testFrenchCompatTranslator,
    );
    expect(result.lines.map((line) => line.slug)).not.toContain("video-transmitter");
    expect(result.lines.map((line) => line.slug)).not.toContain("video-antenna");
  });
});
