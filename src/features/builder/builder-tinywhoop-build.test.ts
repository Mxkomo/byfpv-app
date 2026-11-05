// A complete 65 mm 1S tinywhoop build, end to end: compatibility engine,
// selection chain and dashboard. Test fixtures modelled on an Air65-class
// build (BetaFPV pages) — not catalog data.
import { describe, expect, it } from "vitest";
import type { BuilderSelectionIds } from "../../app/[locale]/builder/builder-battery-selection";
import {
  getBuilderDashboardSlotStates,
  getBuilderSelectionProgress,
} from "../../app/[locale]/builder/builder-dashboard-state";
import {
  getSelectedBuilderComponents,
  getSelectionPageState,
} from "../../app/[locale]/builder/builder-selection-adapters";
import { evaluateFcEscStackCompatibility } from "../../app/[locale]/builder/fc-esc-stack-compatibility";
import type { BuilderCatalogs } from "../../app/[locale]/builder/load-builder-catalogs";
import type { CatalogFcEscStack } from "../catalog/get-fc-esc-stacks";
import { testFrenchCompatTranslator } from "../compatibility/test-compat-translator";
import { getBuilderResult } from "./builder-result";
import {
  battery as fiveInchBattery,
  catalogs as fiveInchCatalogs,
  completeSelection as fiveInchSelection,
} from "./builder-result-test-fixtures";

const common = { brand: "Whoop Demo", description: null, imageUrl: null, priceCents: 1000 };

const whoopFrame = {
  ...common,
  id: "whoop-frame",
  model: "Frame 65",
  slug: "whoop-frame",
  specifications: {
    wheelbase_mm: 65,
    max_prop_size_inches: 1.25,
    motor_mount_patterns_mm: ["3-M1.4-6.6mm"] as [string, ...string[]],
    stack_mount_patterns_mm: ["25.5x25.5"] as [string, ...string[]],
    camera_widths_mm: [14] as [number, ...number[]],
    frame_weight_grams: 2.2,
    frame_format: "whoop",
    digital_vtx_mount_patterns_mm: null,
    duct_diameter_mm: 31,
    frame_class: "tinywhoop-65" as const,
  },
};

const whoopPropeller = {
  ...common,
  id: "whoop-prop-31",
  model: "31mm tri-blade 1mm",
  slug: "whoop-prop-31",
  specifications: {
    diameter_inches: 1.22,
    pitch_inches: null,
    blade_count: 3,
    shaft_hole_mm: 1,
    hub_thickness_mm: null,
    material: "PC",
    mount_type: "press-fit",
    propeller_weight_grams: null,
  },
};

const whoopMotor = {
  ...common,
  id: "whoop-motor-0702",
  model: "0702 30000KV",
  slug: "whoop-motor-0702",
  specifications: {
    stator_width_mm: 7,
    stator_height_mm: 2,
    kv: 30000,
    mount_pattern_mm: "3xM1.4@6.6",
    propeller_mount_type: "press-fit",
    shaft_diameter_mm: 1,
    motor_weight_grams: 1.5,
    min_battery_cells: 1,
    max_battery_cells: 1,
  },
};

const whoopBattery = {
  ...common,
  id: "whoop-battery-bt2",
  model: "1S 300mAh BT2.0",
  slug: "whoop-battery-bt2",
  specifications: {
    chemistry: "LiHV",
    cell_count: 1,
    capacity_mah: 300,
    continuous_discharge_c: 30,
    burst_discharge_c: 60,
    connector_type: "BT2.0",
    battery_weight_grams: 7,
  },
};

const whoopAio: CatalogFcEscStack = {
  id: "whoop-aio",
  brand: "Whoop Demo",
  model: "AIO 5in1",
  slug: "whoop-aio",
  description: null,
  imageUrl: null,
  mountPatternMm: "26x26",
  fcEscConnection: "integrated",
  stackHeightMm: null,
  totalWeightGrams: 3.9,
  priceCents: 6000,
  market: "FR",
  catalogStatus: "active",
  integrationMode: "aio",
  flightControllerSpecifications: {
    controller_type: "AIO 5in1",
    mcu: "STM32G473",
    gyro: "ICM42688P",
    uart_count: null,
    motor_output_count: 4,
    min_battery_cells: 1,
    max_battery_cells: 1,
    mount_pattern_mm: "26x26",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: null,
    has_barometer: false,
    fc_weight_grams: 3.9,
    battery_connector: "BT2.0",
  },
  escSpecifications: {
    esc_type: "4in1",
    motor_output_count: 4,
    continuous_current_amps: 5,
    burst_current_amps: 8,
    min_battery_cells: 1,
    max_battery_cells: 1,
    mount_pattern_mm: "26x26",
    firmware: "Bluejay",
    power_connector_type: null,
    esc_weight_grams: null,
  },
  integratedRadioReceiver: {
    radio_protocol: "ELRS",
    frequency_band: "2.4 GHz",
    telemetry_supported: true,
    antenna_count: 1,
  },
  integratedVideoTransmitter: {
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    max_output_power_mw: 400,
    antenna_connector: null,
    includes_antenna: true,
  },
};

const whoopCamera = {
  ...common,
  id: "whoop-camera",
  model: "Micro analog 1200TVL",
  slug: "whoop-camera",
  specifications: {
    camera_type: "FPV camera",
    video_system: "Analog",
    sensor_type: "CMOS",
    aspect_ratio: "4:3",
    video_resolution: "1200 TVL",
    frame_rate_fps: null,
    field_of_view_degrees: 160,
    min_input_voltage_volts: 3.3,
    max_input_voltage_volts: 5.5,
    camera_format: "Micro",
    camera_width_mm: 14,
    low_light_supported: null,
    camera_weight_grams: null,
  },
};

const catalogs: BuilderCatalogs = {
  ...fiveInchCatalogs,
  frames: [...fiveInchCatalogs.frames, whoopFrame],
  propellers: [...fiveInchCatalogs.propellers, whoopPropeller],
  motors: [...fiveInchCatalogs.motors, whoopMotor],
  batteries: [...fiveInchCatalogs.batteries, whoopBattery],
  fcEscStacks: [whoopAio],
  fpvCameras: [...fiveInchCatalogs.fpvCameras, whoopCamera],
};

// No receiver, VTX, antenna, GPS or buzzer of its own: the AIO carries the
// first three, the frame class hides the last two.
const whoopSelection: BuilderSelectionIds = {
  frameId: whoopFrame.id,
  propellerId: whoopPropeller.id,
  motorId: whoopMotor.id,
  batteryId: whoopBattery.id,
  fcEscStackId: whoopAio.id,
  escId: "",
  flightControllerId: "",
  radioReceiverId: "",
  videoTransmitterId: "",
  gpsModuleId: "",
  buzzerId: "",
  fpvCameraId: whoopCamera.id,
  videoAntennaId: "",
  digitalVtxSystemId: "",
};

const t = testFrenchCompatTranslator;

describe("build tinywhoop 1S complet", () => {
  it("est complet et strictement compatible, sans récepteur, VTX ni antenne séparés", () => {
    const result = getBuilderResult(whoopSelection, catalogs, t);

    expect(result.missingComponents).toEqual([]);
    expect(result.status).toBe("compatible");
    expect(
      result.compatibilityChecks.filter((check) => check.compatibilityStatus !== "compatible"),
    ).toEqual([]);
    expect(result.lines.map((line) => line.slug)).toEqual([
      "fc-esc-stack",
      "frame",
      "propeller",
      "motor",
      "battery",
      "fpv-camera",
    ]);
  });

  it("passe par les règles tinywhoop, et pas par celles d'un récepteur ou VTX autonome", () => {
    const ids = getBuilderResult(whoopSelection, catalogs, t).compatibilityChecks.map(
      (check) => check.id,
    );

    expect(ids).toEqual(
      expect.arrayContaining([
        "frame-duct-propeller",
        "motor-shaft-propeller",
        "frame-fc-esc-stack",
        "battery-connector-fc-esc-stack",
        "video-transmitter-fpv-camera",
      ]),
    );
    for (const absent of [
      "flight-controller-radio-receiver",
      "battery-video-transmitter",
      "flight-controller-radio-receiver-video-transmitter",
      "video-transmitter-video-antenna",
    ]) {
      expect(ids).not.toContain(absent);
    }
  });

  it.each([
    ["une hélice à trou de 1,5 mm", { propellerId: "whoop-prop-15" }, "motor-shaft-propeller"],
    ["une batterie PH2.0", { batteryId: "whoop-battery-ph2" }, "battery-connector-fc-esc-stack"],
    ["une hélice de 40 mm", { propellerId: "whoop-prop-40" }, "frame-duct-propeller"],
  ])("devient incompatible avec %s", (_label, change, failingCheck) => {
    const withVariants: BuilderCatalogs = {
      ...catalogs,
      propellers: [
        ...catalogs.propellers,
        {
          ...whoopPropeller,
          id: "whoop-prop-15",
          specifications: { ...whoopPropeller.specifications, shaft_hole_mm: 1.5 },
        },
        {
          ...whoopPropeller,
          id: "whoop-prop-40",
          specifications: { ...whoopPropeller.specifications, diameter_inches: 1.6 },
        },
      ],
      batteries: [
        ...catalogs.batteries,
        {
          ...whoopBattery,
          id: "whoop-battery-ph2",
          specifications: { ...whoopBattery.specifications, connector_type: "PH2.0" },
        },
      ],
    };
    const result = getBuilderResult({ ...whoopSelection, ...change }, withVariants, t);

    expect(result.status).toBe("incompatible");
    expect(
      result.compatibilityChecks
        .filter((check) => check.compatibilityStatus === "incompatible")
        .map((check) => check.id),
    ).toContain(failingCheck);
  });

  it("à l'étape stack, propose l'AIO 26×26 et refuse une stack 30,5 sur la frame whoop", () => {
    const fiveInchStack: CatalogFcEscStack = {
      ...whoopAio,
      id: "stack-30",
      integrationMode: "two-board-stack",
      integratedRadioReceiver: null,
      integratedVideoTransmitter: null,
      mountPatternMm: "30.5x30.5",
      flightControllerSpecifications: { ...whoopAio.flightControllerSpecifications, mount_pattern_mm: "30.5x30.5" },
      escSpecifications: { ...whoopAio.escSpecifications, mount_pattern_mm: "30.5x30.5" },
    };
    const evaluate = (stack: CatalogFcEscStack) =>
      evaluateFcEscStackCompatibility({ stack, selection: whoopSelection, catalogs, t });

    expect(evaluate(whoopAio).status).toBe("compatible");
    expect(evaluate(fiveInchStack).status).toBe("incompatible");
  });

  it("la chaîne de sélection prend la caméra contre le VTX intégré de l'AIO", () => {
    const selected = getSelectedBuilderComponents(whoopSelection, catalogs, t);

    expect(selected.radioReceiver).toBeUndefined();
    expect(selected.videoTransmitter).toBeUndefined();
    expect(selected.videoTransmitterForDependencies?.id).toBe("bundle:whoop-aio:video-transmitter");
    expect(selected.fpvCamera?.id).toBe(whoopCamera.id);

    const cameraPage = getSelectionPageState({ slug: "fpv-camera", selection: whoopSelection, catalogs, t });
    expect(cameraPage.isDisabled).toBe(false);

    for (const slug of ["radio-receiver", "video-transmitter", "video-antenna"] as const) {
      const page = getSelectionPageState({ slug, selection: whoopSelection, catalogs, t });
      expect(page.isDisabled, slug).toBe(true);
      expect(page.message, slug).toBe(t("Builder.dashboard.messages.aioProvidesComponent"));
    }
    for (const slug of ["gps-module", "buzzer"] as const) {
      const page = getSelectionPageState({ slug, selection: whoopSelection, catalogs, t });
      expect(page.message, slug).toBe(t("Builder.dashboard.messages.notUsedOnFrameClass"));
    }
  });

  it("le dashboard masque GPS et buzzer, marque récepteur/VTX/antenne « inclus », et compte le build complet", () => {
    const slots = getBuilderDashboardSlotStates({ selection: whoopSelection, catalogs });
    const bySlug = new Map(slots.map((slot) => [slot.category.slug, slot]));

    expect(bySlug.has("gps-module")).toBe(false);
    expect(bySlug.has("buzzer")).toBe(false);
    for (const slug of ["radio-receiver", "video-transmitter", "video-antenna"]) {
      expect(bySlug.get(slug as never)?.message, slug).toEqual({ kind: "aioProvidesComponent" });
    }
    const progress = getBuilderSelectionProgress(whoopSelection, catalogs);
    expect(progress.selectedCount).toBe(progress.totalCount);
  });
});

describe("dashboard whoop : numérotation et système vidéo numérique", () => {
  it("numérote les étapes affichées sans trou quand GPS et buzzer sont masqués", () => {
    const positions = getBuilderDashboardSlotStates({ selection: whoopSelection, catalogs }).map(
      (slot) => slot.category.position,
    );
    expect(positions).toEqual(positions.map((_, index) => index + 1));
  });

  it("masque le système vidéo numérique quand l'AIO intègre un VTX, pas quand elle n'a qu'un récepteur", () => {
    const slugsWith = (stack: CatalogFcEscStack) =>
      getBuilderDashboardSlotStates({
        selection: { ...whoopSelection, fcEscStackId: stack.id },
        catalogs: { ...catalogs, fcEscStacks: [stack] },
      }).map((slot) => slot.category.slug);

    expect(slugsWith(whoopAio)).not.toContain("digital-vtx-system");
    expect(slugsWith({ ...whoopAio, id: "rx-only-aio", integratedVideoTransmitter: null })).toContain(
      "digital-vtx-system",
    );
    expect(
      getSelectionPageState({ slug: "digital-vtx-system", selection: whoopSelection, catalogs, t }).message,
    ).toBe(t("Builder.dashboard.messages.aioHasVideoTransmitter"));
  });
});

// A 3in1 board for a digital system (BETAFPV Matrix 1S 3in1 HD shape): FC +
// ESC + receiver, no VTX item — the review declared « Pas de VTX intégré ».
describe("AIO 3in1 sans VTX intégré", () => {
  const threeInOne: CatalogFcEscStack = { ...whoopAio, id: "aio-3in1", integratedVideoTransmitter: null };
  const threeInOneCatalogs: BuilderCatalogs = { ...catalogs, fcEscStacks: [threeInOne] };
  const selection = { ...whoopSelection, fcEscStackId: threeInOne.id };

  it("couvre le récepteur mais demande un VTX ou un système numérique séparé", () => {
    const result = getBuilderResult(selection, threeInOneCatalogs, t);

    expect(result.status).toBe("incomplete");
    expect(result.missingComponentSlugs).toContain("video-transmitter");
    expect(result.missingComponentSlugs).not.toContain("radio-receiver");
  });

  it("au dashboard : récepteur « inclus », VTX et système numérique proposés", () => {
    const slots = getBuilderDashboardSlotStates({ selection, catalogs: threeInOneCatalogs });
    const slot = (slug: string) => slots.find((candidate) => candidate.category.slug === slug);

    expect(slot("radio-receiver")?.message).toEqual({ kind: "aioProvidesComponent" });
    expect(slot("video-transmitter")?.message).not.toEqual({ kind: "aioProvidesComponent" });
    expect(slot("video-antenna")?.message).not.toEqual({ kind: "aioProvidesComponent" });
    expect(slot("digital-vtx-system")).toBeDefined();
    const progress = getBuilderSelectionProgress(selection, threeInOneCatalogs);
    expect(progress.selectedCount).toBeLessThan(progress.totalCount);
  });
});

describe("sans classe de frame, le 5\" ne change pas", () => {
  it("garde GPS et buzzer au dashboard et aucune étape « incluse »", () => {
    const slots = getBuilderDashboardSlotStates({ selection: fiveInchSelection, catalogs: fiveInchCatalogs });
    const slugs = slots.map((slot) => slot.category.slug);

    expect(slugs).toContain("gps-module");
    expect(slugs).toContain("buzzer");
    expect(slugs).toContain("digital-vtx-system");
    expect(slots.map((slot) => slot.category.position)).toEqual(
      Array.from({ length: 14 }, (_, index) => index + 1),
    );
    expect(slots.some((slot) => slot.message?.kind === "aioProvidesComponent")).toBe(false);
  });

  it("garde son verdict strict et ses lignes", () => {
    const result = getBuilderResult(fiveInchSelection, fiveInchCatalogs, t);
    expect(result.status).toBe("compatible");
    expect(result.lines.map((line) => line.slug)).toContain("radio-receiver");
    expect(fiveInchBattery.specifications.connector_type).toBeTruthy();
  });
});
