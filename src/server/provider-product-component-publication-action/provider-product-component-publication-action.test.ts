import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  BatteryPublicationError,
} from "../battery-publication/battery-publication-errors";
import { EscPublicationError } from "../esc-publication/esc-publication-errors";
import { FlightControllerPublicationError } from "../flight-controller-publication/flight-controller-publication-errors";
import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import { ComponentPublicationRegistryError } from "../component-publication-registry";
import { FramePublicationError } from "../frame-publication";
import { MotorPublicationError } from "../motor-publication";
import {
  ProviderProductComponentPublicationFormError,
} from "../provider-product-component-publication-form";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../provider-product-component-publication-form";
import {
  createProviderProductComponentPublicationEvaluationService,
} from "../provider-product-component-publication-evaluation/provider-product-component-publication-evaluation";
import type {
  ProviderProductComponentPublicationEvaluationDependencies,
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "../provider-product-component-publication-evaluation/provider-product-component-publication-evaluation-types";
import type {
  ProviderProductComponentLifecycleService,
  ProviderProductComponentPublicationResultFor,
  ProviderProductComponentPublicationRequestFor,
} from "../provider-product-component-lifecycle";
import { PropellerPublicationError } from "../propeller-publication";
import {
  prepareBatteryPublicationDraft,
  prepareEscPublicationDraft,
  prepareFlightControllerPublicationDraft,
  prepareFpvCameraPublicationDraft,
  prepareFramePublicationDraft,
  preparePropellerPublicationDraft,
} from "../provider-publication-readiness";
import {
  prepareMotorPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import { prepareGenericPublicationDraft } from "../generic-component-publication/generic-component-publication-draft";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-transmitter-config";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-antenna-config";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/radio-receiver-config";
import type {
  submitProviderProductComponentPublicationAction,
} from "../../app/review/[providerProductId]/publication/provider-product-component-publication-action";
import {
  executeProviderProductComponentPublicationAction,
  PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE,
} from "./provider-product-component-publication-action";
import {
  createProviderProductComponentPublicationRevalidationPaths,
} from "./provider-product-component-publication-action-support";
import type {
  ExecuteProviderProductComponentPublicationActionInput,
  ProviderProductComponentPublicationActionParsedForm,
  ProviderProductComponentPublicationActionState,
  ProviderProductComponentPublicationPreviewActionState,
  ProviderProductComponentPublishedActionState,
} from "./provider-product-component-publication-action-types";

type IsAssignable<From, To> = [From] extends [To] ? true : false;

const parserMocks = vi.hoisted(() => ({
  parse: vi.fn(),
}));

vi.mock(
  "../provider-product-component-publication-form",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../provider-product-component-publication-form")
    >()),
    parseProviderProductComponentPublicationForm: parserMocks.parse,
  }),
);

const frameParsed = {
  category: "frame",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-frame",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"frame">;

const batteryParsed = {
  category: "battery",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-battery",
      overrides: {
        brand: "Tattu",
        model: "R-Line 4S 1300",
        slug: "client-battery-slug",
        description: null,
        imageUrl: null,
        specifications: {
          chemistry: "LiPo",
          cell_count: 4,
          capacity_mah: 1300,
          continuous_discharge_c: 120,
          burst_discharge_c: 240,
          connector_type: "XT60",
          battery_weight_grams: 154.5,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"battery">;

const fpvCameraParsed = {
  category: "fpv-camera",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-fpv-camera",
      overrides: {
        brand: "Foxeer",
        model: "Razer Mini V3",
        slug: "client-fpv-camera-slug",
        description: null,
        imageUrl: null,
        specifications: {
          camera_type: null,
          video_system: "NTSC/PAL",
          sensor_type: "1/3\" CMOS",
          aspect_ratio: "4:3",
          video_resolution: "1200TVL",
          frame_rate_fps: null,
          field_of_view_degrees: null,
          min_input_voltage_volts: 5,
          max_input_voltage_volts: 36,
          camera_format: "nano",
          camera_width_mm: 14,
          low_light_supported: null,
          camera_weight_grams: null,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"fpv-camera">;

const videoTransmitterParsed = {
  category: "video-transmitter",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-video-transmitter",
      overrides: {
        brand: "Rush",
        model: "Tank Solo",
        slug: "client-video-transmitter-slug",
        description: null,
        imageUrl: null,
        specifications: {
          transmitter_type: "Analog",
          video_system: "Analog",
          frequency_band: "5.8GHz",
          channel_count: 40,
          min_battery_cells: 2,
          max_battery_cells: 6,
          power_source: "direct-battery",
          max_output_power_mw: 800,
          fc_connection: "UART",
          uart_count_required: 1,
          antenna_connector: "MMCX",
          pit_mode_supported: null,
          microphone_supported: null,
          vtx_weight_grams: 5.2,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"video-transmitter">;

const videoAntennaParsed = {
  category: "video-antenna",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-video-antenna",
      overrides: {
        brand: "TrueRC",
        model: "Singularity",
        slug: "client-video-antenna-slug",
        description: null,
        imageUrl: null,
        specifications: {
          antenna_type: "Patch",
          frequency_band: "5.8GHz",
          polarization: "RHCP",
          connector_type: "MMCX",
          gain_dbi: 8,
          impedance_ohms: null,
          vswr: null,
          max_input_power_watts: 25,
          cable_length_mm: 100,
          antenna_length_mm: 45,
          mounting_style: "Screw-on",
          weather_resistant: false,
          antenna_weight_grams: 12,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"video-antenna">;

const radioReceiverParsed = {
  category: "radio-receiver",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-radio-receiver",
      overrides: {
        brand: "TBS",
        model: "Nano RX",
        slug: "client-radio-receiver-slug",
        description: null,
        imageUrl: null,
        specifications: {
          receiver_type: "Diversity",
          radio_protocol: "Crossfire",
          frequency_band: "915MHz",
          fc_connection: "UART",
          uart_count_required: 1,
          telemetry_supported: true,
          diversity_type: null,
          antenna_count: 2,
          min_input_voltage_volts: 4.5,
          max_input_voltage_volts: 5.5,
          failsafe_supported: null,
          receiver_weight_grams: 1.2,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"radio-receiver">;

const escParsed = {
  category: "esc",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-esc",
      overrides: {
        brand: "Hobbywing",
        model: "XRotor 60A 4-in-1",
        slug: "client-esc-slug",
        description: null,
        imageUrl: null,
        specifications: {
          esc_type: "4-in-1",
          motor_output_count: 4,
          continuous_current_amps: 60,
          burst_current_amps: 80,
          min_battery_cells: 3,
          max_battery_cells: 6,
          mount_pattern_mm: "30.5x30.5",
          firmware: "BLHeli_32",
          power_connector_type: "XT60",
          esc_weight_grams: 17.5,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"esc">;

const flightControllerParsed = {
  category: "flight-controller",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-fc",
      overrides: {
        brand: "SpeedyBee",
        model: "F405 V4",
        slug: "client-flight-controller-slug",
        description: null,
        imageUrl: null,
        specifications: {
          controller_type: "standalone",
          mcu: "F405",
          gyro: "BMI270",
          uart_count: 5,
          motor_output_count: 8,
          min_battery_cells: 3,
          max_battery_cells: 6,
          mount_pattern_mm: "30.5x30.5",
          firmware: "Betaflight",
          has_osd: false,
          blackbox_storage_mb: 16,
          has_barometer: false,
          fc_weight_grams: 8.2,
        },
      },
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"flight-controller">;

const motorAcknowledgements = Object.freeze([
  {
    code: "missing-motor-title-signal" as const,
    fingerprint: `motor-quality-v1:${"a".repeat(64)}`,
  },
]);

const motorParsed = {
  category: "motor",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-motor",
      overrides: {},
      acknowledgedQualityWarnings: motorAcknowledgements,
      note: "validated note",
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"motor">;

const propellerParsed = {
  category: "propeller",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-propeller",
      overrides: {},
      acknowledgedQualityWarningCodes: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"propeller">;

const frameResult = {
  providerProductId: "provider-product-frame",
  publicComponentId: "component-frame",
  publicationId: "publication-frame",
  category: "frame",
  slug: "frame-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"frame">
>;

const batteryResult = {
  providerProductId: "provider-product-battery",
  publicComponentId: "component-battery",
  publicationId: "publication-battery",
  category: "battery",
  slug: "server-battery-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"battery">
>;

const escResult = {
  providerProductId: "provider-product-esc",
  publicComponentId: "component-esc",
  publicationId: "publication-esc",
  category: "esc",
  slug: "server-esc-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"esc">
>;

const flightControllerResult = {
  providerProductId: "provider-product-fc",
  publicComponentId: "component-fc",
  publicationId: "publication-fc",
  category: "flight-controller",
  slug: "server-flight-controller-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"flight-controller">
>;

const motorResult = {
  providerProductId: "provider-product-motor",
  publicComponentId: "component-motor",
  publicationId: "publication-motor",
  category: "motor",
  slug: "motor-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"motor">
>;

const propellerResult = {
  providerProductId: "provider-product-propeller",
  publicComponentId: "component-propeller",
  publicComponentSlug: "propeller-slug",
  publicationId: "publication-propeller",
  publicationStatus: "published",
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"propeller">
>;

const frameEvaluation = {
  category: "frame",
  draft: prepareFramePublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-frame",
      reviewStatus: "approved",
      reviewedCategory: "frame",
      title: "ByFPV Frame",
      imageUrl: null,
    },
    extraction: null,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"frame">;

const batteryEvaluation = {
  category: "battery",
  draft: prepareBatteryPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-battery",
      reviewStatus: "approved",
      reviewedCategory: "battery",
      title: "Tattu R-Line 4S 1300mAh LiPo battery",
      imageUrl: null,
      classification: {
        category: "battery",
        confidence: "high",
      },
    },
    extraction: null,
    overrides: batteryParsed.executionArguments.input.overrides,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"battery">;

const fpvCameraEvaluation = {
  category: "fpv-camera",
  draft: prepareFpvCameraPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-fpv-camera",
      reviewStatus: "approved",
      reviewedCategory: "fpv-camera",
      title: "Foxeer Razer Mini V3 1200TVL FPV Camera",
      imageUrl: null,
      classification: {
        category: "fpv-camera",
        confidence: "high",
      },
    },
    extraction: null,
    overrides: fpvCameraParsed.executionArguments.input.overrides,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"fpv-camera">;

const videoTransmitterEvaluation = {
  category: "video-transmitter",
  draft: prepareGenericPublicationDraft(VIDEO_TRANSMITTER_PUBLICATION_CONFIG, {
    providerProduct: {
      providerProductId: "provider-product-video-transmitter",
      reviewStatus: "approved",
      reviewedCategory: "video-transmitter",
      title: "Rush Tank Solo 5.8GHz VTX",
      imageUrl: null,
      classification: {
        category: "video-transmitter",
        confidence: "high",
      },
    },
    extraction: null,
    overrides: videoTransmitterParsed.executionArguments.input.overrides,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"video-transmitter">;

const videoAntennaEvaluation = {
  category: "video-antenna",
  draft: prepareGenericPublicationDraft(VIDEO_ANTENNA_PUBLICATION_CONFIG, {
    providerProduct: {
      providerProductId: "provider-product-video-antenna",
      reviewStatus: "approved",
      reviewedCategory: "video-antenna",
      title: "TrueRC Singularity 5.8GHz Antenna",
      imageUrl: null,
      classification: {
        category: "video-antenna",
        confidence: "high",
      },
    },
    extraction: null,
    overrides: videoAntennaParsed.executionArguments.input.overrides,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"video-antenna">;

const radioReceiverEvaluation = {
  category: "radio-receiver",
  draft: prepareGenericPublicationDraft(RADIO_RECEIVER_PUBLICATION_CONFIG, {
    providerProduct: {
      providerProductId: "provider-product-radio-receiver",
      reviewStatus: "approved",
      reviewedCategory: "radio-receiver",
      title: "TBS Nano RX Crossfire",
      imageUrl: null,
      classification: {
        category: "radio-receiver",
        confidence: "high",
      },
    },
    extraction: null,
    overrides: radioReceiverParsed.executionArguments.input.overrides,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"radio-receiver">;

const escEvaluation = {
  category: "esc",
  draft: prepareEscPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-esc",
      reviewStatus: "approved",
      reviewedCategory: "esc",
      title: "Hobbywing XRotor 60A 4-in-1 ESC",
      imageUrl: null,
      classification: { category: "esc", confidence: "high" },
    },
    extraction: null,
    overrides: escParsed.executionArguments.input.overrides,
  }),
  quality: {
    blockers: [], warnings: [], acknowledgedWarnings: [],
    unacknowledgedWarnings: [], staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"esc">;

const flightControllerEvaluation = {
  category: "flight-controller",
  draft: prepareFlightControllerPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-fc",
      reviewStatus: "approved",
      reviewedCategory: "flight-controller",
      title: "SpeedyBee F405 Flight Controller",
      imageUrl: null,
      classification: { category: "flight-controller", confidence: "high" },
    },
    extraction: null,
    overrides: flightControllerParsed.executionArguments.input.overrides,
  }),
  quality: {
    blockers: [], warnings: [], acknowledgedWarnings: [],
    unacknowledgedWarnings: [], staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;

const motorEvaluation = {
  category: "motor",
  draft: prepareMotorPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-motor",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "ByFPV Motor",
      imageUrl: null,
    },
    extraction: null,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  },
  technicalReference: {
    structuredSourceRevision: 4,
    variantResolutionKey: "variant-resolution:unavailable",
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"motor">;

const propellerEvaluation = {
  category: "propeller",
  draft: preparePropellerPublicationDraft({
    providerProduct: {
      id: "provider-product-propeller",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "ByFPV Propeller",
      imageUrl: null,
    },
    extraction: null,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarningCodes: [],
    missingAcknowledgementCodes: [],
    canPublish: false,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"propeller">;

function createLifecycleService() {
  return {
    executePublication: vi.fn(),
    executeWithdrawal: vi.fn(),
  } as unknown as ProviderProductComponentLifecycleService;
}

function createEvaluationService(): {
  service: ProviderProductComponentPublicationEvaluationService;
  evaluators:
    ProviderProductComponentPublicationEvaluationDependencies["evaluators"];
} {
  const evaluators = {
    battery: vi.fn(async () => batteryEvaluation),
    "fpv-camera": vi.fn(async () => fpvCameraEvaluation),
    "video-transmitter": vi.fn(async () => videoTransmitterEvaluation),
    "video-antenna": vi.fn(async () => videoAntennaEvaluation),
    "digital-vtx-system": vi.fn(async (): Promise<never> => {
      throw new Error("digital-vtx-system evaluator not used in this test.");
    }),
    "radio-receiver": vi.fn(async () => radioReceiverEvaluation),
    "gps-module": vi.fn(async (): Promise<never> => {
      throw new Error("gps-module evaluator not used in this test.");
    }),
    buzzer: vi.fn(async (): Promise<never> => {
      throw new Error("buzzer evaluator not used in this test.");
    }),
    esc: vi.fn(async () => escEvaluation),
    "flight-controller": vi.fn(async () => flightControllerEvaluation),
    frame: vi.fn(async () => frameEvaluation),
    motor: vi.fn(async () => motorEvaluation),
    propeller: vi.fn(async () => propellerEvaluation),
  } satisfies
    ProviderProductComponentPublicationEvaluationDependencies["evaluators"];

  return {
    evaluators,
    service:
      createProviderProductComponentPublicationEvaluationService({
        evaluators,
      }),
  };
}

function formData() {
  return new FormData();
}

async function execute(
  parsed: ProviderProductComponentPublicationActionParsedForm,
  result:
    | typeof batteryResult
    | typeof escResult
    | ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"flight-controller">
      >
    | typeof frameResult
    | typeof motorResult
    | typeof propellerResult,
) {
  const lifecycleService = createLifecycleService();
  const evaluation = createEvaluationService();
  parserMocks.parse.mockReturnValue(parsed);
  vi.mocked(lifecycleService.executePublication).mockResolvedValue(result);

  const actionResult =
    await executeProviderProductComponentPublicationAction({
      category: parsed.category,
      providerProductId: parsed.executionArguments.input.providerProductId,
      formData: formData(),
      lifecycleService,
      evaluationService: evaluation.service,
    });

  return {
    actionResult,
    evaluationService: evaluation.service,
    evaluators: evaluation.evaluators,
    lifecycleService,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("types and states", () => {
  it("keeps the exact available category union", () => {
    expectTypeOf<AvailableComponentPublicationCategory>().toEqualTypeOf<
      | "frame"
      | "motor"
      | "propeller"
      | "battery"
      | "fpv-camera"
      | "video-transmitter"
      | "video-antenna"
      | "digital-vtx-system"
      | "radio-receiver"
      | "gps-module"
      | "buzzer"
      | "esc"
      | "flight-controller"
    >();
  });

  it("keeps the exact battery publication result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "battery" }
      >["result"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"battery">
      >
    >();
  });

  it("exposes a frozen idle initial state", () => {
    expect(PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE).toEqual({
      kind: "idle",
    });
    expect(Object.isFrozen(PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE))
      .toBe(true);
  });

  it("keeps preview states discriminated by category", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewActionState,
        { category: "frame" }
      >["parsedForm"]
    >().toEqualTypeOf<
      ParsedProviderProductComponentPublicationFormFor<"frame">
    >();
  });

  it("keeps the exact frame publication result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "frame" }
      >["result"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"frame">
      >
    >();
  });

  it("keeps the exact motor publication result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "motor" }
      >["result"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"motor">
      >
    >();
  });

  it("keeps the exact propeller publication result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "propeller" }
      >["result"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"propeller">
      >
    >();
  });

  it("does not expose repository or clock in parsed forms", () => {
    type FrameArguments = Extract<
      ProviderProductComponentPublicationActionParsedForm,
      { category: "frame" }
    >["executionArguments"];
    expectTypeOf<"repository" extends keyof FrameArguments ? true : false>()
      .toEqualTypeOf<false>();
    expectTypeOf<"clock" extends keyof FrameArguments ? true : false>()
      .toEqualTypeOf<false>();
  });

  it("keeps the bound action compatible with useActionState", () => {
    type ActionParameters =
      Parameters<typeof submitProviderProductComponentPublicationAction>;
    type BoundParameters = ActionParameters extends [
      unknown,
      unknown,
      ...infer TParameters,
    ]
      ? TParameters
      : never;
    type BoundAction = (
      ...parameters: BoundParameters
    ) => ReturnType<typeof submitProviderProductComponentPublicationAction>;

    expectTypeOf<BoundAction>().toMatchTypeOf<
      (
        previousState: ProviderProductComponentPublicationActionState,
        formData: FormData,
      ) => Promise<ProviderProductComponentPublicationActionState>
    >();
  });
});

describe("preview", () => {
  it("returns a flight controller preview without writing", async () => {
    const parsed = {
      ...flightControllerParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult, evaluators, lifecycleService } =
      await execute(parsed, flightControllerResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "flight-controller",
      parsedForm: parsed,
      evaluation: flightControllerEvaluation,
    });
    expect(evaluators["flight-controller"]).toHaveBeenCalledOnce();
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(actionResult.revalidationPaths).toEqual([]);
  });

  it("returns an esc preview without writing or revalidating", async () => {
    const parsed = { ...escParsed, intent: "preview" as const, confirmed: false };
    const { actionResult, evaluators, lifecycleService } =
      await execute(parsed, escResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "esc",
      parsedForm: parsed,
      evaluation: escEvaluation,
    });
    expect(evaluators.esc).toHaveBeenCalledOnce();
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(actionResult.revalidationPaths).toEqual([]);
  });

  it("returns a battery preview without calling the lifecycle", async () => {
    const parsed = {
      ...batteryParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult, evaluators, lifecycleService } =
      await execute(parsed, batteryResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "battery",
      parsedForm: parsed,
      evaluation: batteryEvaluation,
    });
    expect(evaluators.battery).toHaveBeenCalledOnce();
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
  });

  it("returns a frame preview", async () => {
    const parsed = { ...frameParsed, intent: "preview" as const, confirmed: false };
    const { actionResult } = await execute(parsed, frameResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "frame",
    });
  });

  it("returns a motor preview", async () => {
    const parsed = {
      ...motorParsed,
      intent: "preview" as const,
      confirmed: false,
      executionArguments: {
        input: {
          ...motorParsed.executionArguments.input,
          humanConfirmations: {
            identity: true,
            specifications: false,
            technicalReference: motorEvaluation.technicalReference,
          },
        },
      },
    };
    const { actionResult } = await execute(parsed, motorResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "motor",
      technicalReference: motorEvaluation.technicalReference,
      humanConfirmations: {
        identity: true,
        specifications: false,
      },
    });
  });

  it("returns absent motor confirmations as explicitly false", async () => {
    const parsed = {
      ...motorParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult } = await execute(parsed, motorResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "motor",
      humanConfirmations: {
        identity: false,
        specifications: false,
      },
    });
  });

  it("returns a propeller preview", async () => {
    const parsed = {
      ...propellerParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult } = await execute(parsed, propellerResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "propeller",
    });
  });

  it("preserves the parsed form by identity", async () => {
    const parsed = { ...frameParsed, intent: "preview" as const, confirmed: false };
    const { actionResult } = await execute(parsed, frameResult);

    expect(
      actionResult.state.kind === "validated-preview"
        ? actionResult.state.parsedForm
        : null,
    ).toBe(parsed);
  });

  it("does not call the lifecycle for previews", async () => {
    const parsed = { ...motorParsed, intent: "preview" as const, confirmed: false };
    const { lifecycleService } = await execute(parsed, motorResult);

    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("does not produce preview revalidation paths", async () => {
    const parsed = {
      ...propellerParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult } = await execute(parsed, propellerResult);

    expect(actionResult.revalidationPaths).toEqual([]);
  });
});

describe("publication", () => {
  it("publishes the exact motor identity retained by the validated preview", async () => {
    const lifecycleService = createLifecycleService();
    const evaluation = createEvaluationService();
    const structuredSpecSourceRepository = {
      getSource: vi.fn(async () => ({
        id: "source-motor",
        providerProductId: "provider-product-motor",
        category: "motor" as const,
        sourceVersion: "motor-draft-v1",
        revision: 4,
        currentExtractionId: "extraction-motor-4",
        sourceSnapshotId: "snapshot-motor",
        specs: {
          stator_width_mm: 22,
          stator_height_mm: 7,
          kv: 1750,
          mount_pattern_mm: "16x16",
          propeller_mount_type: "standard-shaft",
          shaft_diameter_mm: 5,
          motor_weight_grams: 30.5,
          min_battery_cells: 6,
          max_battery_cells: 6,
        },
        createdBy: "review-manual-spec-edit",
        createdAt: new Date("2026-07-31T10:00:00Z"),
        updatedAt: new Date("2026-07-31T10:05:00Z"),
      })),
    } as never;
    const confirmedInput = {
      providerProductId: "provider-product-motor",
      overrides: {
        brand: "iFlight",
        model: "XING2 2207 1750KV",
        slug: "iflight-xing2-2207-1750kv",
        description: null,
        imageUrl: null,
        specifications: {
          stator_width_mm: 22,
          stator_height_mm: 7,
          kv: 1750,
          mount_pattern_mm: "16x16",
          propeller_mount_type: "standard-shaft",
          shaft_diameter_mm: 5,
          motor_weight_grams: 30.5,
          min_battery_cells: 6,
          max_battery_cells: 6,
        },
      },
      acknowledgedQualityWarnings: [],
      humanConfirmations: {
        identity: true,
        specifications: true,
        technicalReference: motorEvaluation.technicalReference,
      },
      note: null,
    } satisfies ParsedProviderProductComponentPublicationFormFor<"motor">["executionArguments"]["input"];
    const previewParsed = {
      category: "motor",
      intent: "preview",
      confirmed: false,
      executionArguments: { input: confirmedInput },
    } satisfies ParsedProviderProductComponentPublicationFormFor<"motor">;
    const submittedFormData = new FormData();
    submittedFormData.set("structuredSourceRevision", "4");

    parserMocks.parse.mockReturnValueOnce(previewParsed);
    const preview = await executeProviderProductComponentPublicationAction({
      category: "motor",
      providerProductId: "provider-product-motor",
      formData: submittedFormData,
      lifecycleService,
      evaluationService: evaluation.service,
      structuredSpecSourceRepository,
    });
    expect(preview.state.kind).toBe("validated-preview");

    const publishParsed = {
      ...previewParsed,
      intent: "publish" as const,
      confirmed: true,
      executionArguments: {
        input: {
          ...confirmedInput,
          overrides: { ...confirmedInput.overrides },
        },
      },
    } satisfies ParsedProviderProductComponentPublicationFormFor<"motor">;
    parserMocks.parse.mockReturnValueOnce(publishParsed);
    vi.mocked(lifecycleService.executePublication).mockResolvedValue(
      motorResult,
    );

    const published = await executeProviderProductComponentPublicationAction({
      category: "motor",
      providerProductId: "provider-product-motor",
      formData: submittedFormData,
      lifecycleService,
      evaluationService: evaluation.service,
      structuredSpecSourceRepository,
      previousState: preview.state,
    });

    expect(published.state.kind).toBe("published");
    const request = vi.mocked(lifecycleService.executePublication).mock.calls[0]?.[0];
    expect(request?.category).toBe("motor");
    if (request?.category !== "motor") throw new Error("Expected motor request.");
    expect(request.executionArguments.input.overrides).toBe(
      previewParsed.executionArguments.input.overrides,
    );
    expect(request.executionArguments.input.overrides).toMatchObject({
      brand: "iFlight",
      model: "XING2 2207 1750KV",
      slug: "iflight-xing2-2207-1750kv",
    });
  });

  it("requires the matching current structured-source preview before publication", async () => {
    const lifecycleService = createLifecycleService();
    const evaluation = createEvaluationService();
    const source = {
      id: "source-frame",
      providerProductId: "provider-product-frame",
      category: "frame" as const,
      sourceVersion: "frame-draft-v1" as const,
      revision: 2,
      currentExtractionId: "extraction-frame-2",
      specs: {
        wheelbase_mm: 225,
        max_prop_size_inches: 5,
        motor_mount_patterns_mm: ["16x16"],
        stack_mount_patterns_mm: ["30.5x30.5"],
        camera_widths_mm: [19],
        frame_weight_grams: 120,
        frame_format: "freestyle",
      },
      createdBy: null,
      createdAt: new Date("2026-07-26T10:00:00Z"),
      updatedAt: new Date("2026-07-26T10:05:00Z"),
    };
    const structuredSpecSourceRepository = {
      getSource: vi.fn(async () => source),
    } as never;
    const submittedFormData = new FormData();
    submittedFormData.set("structuredSourceRevision", "2");
    const parsedPreview = {
      ...frameParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    parserMocks.parse.mockReturnValueOnce(parsedPreview);

    const preview =
      await executeProviderProductComponentPublicationAction({
        category: "frame",
        providerProductId: "provider-product-frame",
        formData: submittedFormData,
        lifecycleService,
        evaluationService: evaluation.service,
        structuredSpecSourceRepository,
      });

    expect(preview.state).toMatchObject({
      kind: "validated-preview",
      category: "frame",
      structuredSourceRevision: 2,
    });

    parserMocks.parse.mockReturnValueOnce(frameParsed);
    const withoutPreview =
      await executeProviderProductComponentPublicationAction({
        category: "frame",
        providerProductId: "provider-product-frame",
        formData: submittedFormData,
        lifecycleService,
        evaluationService: evaluation.service,
        structuredSpecSourceRepository,
      });

    expect(withoutPreview.state).toMatchObject({
      kind: "error",
      code: "preview-required",
    });
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();

    parserMocks.parse.mockReturnValueOnce(frameParsed);
    vi.mocked(lifecycleService.executePublication).mockResolvedValue(
      frameResult,
    );
    const published =
      await executeProviderProductComponentPublicationAction({
        category: "frame",
        providerProductId: "provider-product-frame",
        formData: submittedFormData,
        lifecycleService,
        evaluationService: evaluation.service,
        structuredSpecSourceRepository,
        previousState: preview.state,
      });

    expect(published.state).toMatchObject({
      kind: "published",
      category: "frame",
    });
    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "frame",
      executionArguments: {
        ...frameParsed.executionArguments,
        input: {
          ...frameParsed.executionArguments.input,
          structuredSourceRevision: 2,
        },
      },
    });
  });

  it("re-evaluates then publishes flight-controller through the lifecycle", async () => {
    const { evaluators, lifecycleService, actionResult } =
      await execute(flightControllerParsed, flightControllerResult);

    expect(evaluators["flight-controller"]).toHaveBeenCalledOnce();
    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "flight-controller",
      executionArguments: flightControllerParsed.executionArguments,
    });
    expect(actionResult.state).toEqual({
      kind: "published",
      category: "flight-controller",
      result: flightControllerResult,
    });
  });

  it("refuses flight-controller publication without confirmation", async () => {
    const parsed = { ...flightControllerParsed, confirmed: false };
    const { actionResult, lifecycleService } =
      await execute(parsed, flightControllerResult);

    expect(actionResult.state).toMatchObject({
      kind: "error",
      category: "flight-controller",
      code: "confirmation-required",
    });
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
  });

  it("preserves the common changed false result", async () => {
    const unchangedResult = {
      ...flightControllerResult,
      changed: false,
    } satisfies ProviderProductComponentPublicationResultFor<
      ProviderProductComponentPublicationRequestFor<"flight-controller">
    >;
    const { actionResult } = await execute(
      flightControllerParsed,
      unchangedResult,
    );

    expect(actionResult.state).toEqual({
      kind: "published",
      category: "flight-controller",
      result: unchangedResult,
    });
  });

  it("returns only a safe flight controller domain error", async () => {
    const lifecycleService = createLifecycleService();
    const evaluation = createEvaluationService();
    parserMocks.parse.mockReturnValue(flightControllerParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(
      new FlightControllerPublicationError(
        "repository-error",
        "Publication du contrôleur de vol impossible.",
      ),
    );

    const result = await executeProviderProductComponentPublicationAction({
      category: "flight-controller",
      providerProductId: "provider-product-fc",
      formData: formData(),
      lifecycleService,
      evaluationService: evaluation.service,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      category: "flight-controller",
      code: "repository-error",
      message: "Publication du contrôleur de vol impossible.",
    });
    expect(JSON.stringify(result)).not.toMatch(/SQL|DATABASE_URL|postgres:\/\//);
  });

  it("re-evaluates then publishes esc through the generic lifecycle", async () => {
    const { evaluators, lifecycleService, actionResult } =
      await execute(escParsed, escResult);

    expect(evaluators.esc).toHaveBeenCalledOnce();
    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "esc",
      executionArguments: escParsed.executionArguments,
    });
    expect(actionResult.state).toEqual({
      kind: "published",
      category: "esc",
      result: escResult,
    });
  });

  it("publishes battery only after a valid server evaluation", async () => {
    const { evaluators, lifecycleService, actionResult } =
      await execute(batteryParsed, batteryResult);

    expect(evaluators.battery).toHaveBeenCalledOnce();
    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "battery",
      executionArguments: batteryParsed.executionArguments,
    });
    expect(actionResult.state).toEqual({
      kind: "published",
      category: "battery",
      result: batteryResult,
    });
  });

  it("does not call the lifecycle when battery quality blocks publication", async () => {
    const lifecycleService = createLifecycleService();
    const evaluation = createEvaluationService();
    vi.mocked(evaluation.evaluators.battery).mockResolvedValueOnce({
      ...batteryEvaluation,
      quality: {
        ...batteryEvaluation.quality,
        canProceedToPublicationValidation: false,
      },
    });
    parserMocks.parse.mockReturnValue(batteryParsed);

    const result = await executeProviderProductComponentPublicationAction({
      category: "battery",
      providerProductId: "provider-product-battery",
      formData: formData(),
      lifecycleService,
      evaluationService: evaluation.service,
    });

    expect(result.state).toEqual({
      kind: "error",
      category: "battery",
      code: "publication-failed",
      message:
        "La validation du brouillon batterie ne permet pas la publication.",
      issues: [],
    });
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(result.revalidationPaths).toEqual([]);
  });

  it("publishes frame through the lifecycle", async () => {
    const { lifecycleService } = await execute(frameParsed, frameResult);

    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "frame",
      executionArguments: frameParsed.executionArguments,
    });
  });

  it("publishes motor through the lifecycle", async () => {
    const { lifecycleService } = await execute(motorParsed, motorResult);

    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "motor",
      executionArguments: motorParsed.executionArguments,
    });
  });

  it("publishes propeller through the lifecycle", async () => {
    const { lifecycleService } = await execute(propellerParsed, propellerResult);

    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "propeller",
      executionArguments: propellerParsed.executionArguments,
    });
  });

  it("preserves the historical input by identity", async () => {
    const { lifecycleService } = await execute(frameParsed, frameResult);
    const request = vi.mocked(lifecycleService.executePublication).mock.calls[0]?.[0];

    expect(request?.executionArguments.input).toBe(
      frameParsed.executionArguments.input,
    );
  });

  it("preserves acknowledgement objects by identity", async () => {
    const { lifecycleService } = await execute(motorParsed, motorResult);
    const request = vi.mocked(lifecycleService.executePublication).mock.calls[0]?.[0];

    expect(
      request?.category === "motor"
        ? request.executionArguments.input.acknowledgedQualityWarnings
        : null,
    ).toBe(motorAcknowledgements);
  });

  it("preserves the publication result by identity", async () => {
    const { actionResult } = await execute(propellerParsed, propellerResult);

    expect(
      actionResult.state.kind === "published"
        ? actionResult.state.result
        : null,
    ).toBe(propellerResult);
  });

  it("calls only executePublication", async () => {
    const { lifecycleService } = await execute(motorParsed, motorResult);

    expect(lifecycleService.executePublication).toHaveBeenCalledTimes(1);
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("requires explicit confirmation before publication", async () => {
    const parsed = { ...frameParsed, confirmed: false };
    const { actionResult, lifecycleService } = await execute(parsed, frameResult);

    expect(actionResult.state).toEqual({
      kind: "error",
      category: "frame",
      code: "confirmation-required",
      message: "Confirmez explicitement la publication.",
      issues: [
        {
          field: "confirmPublication",
          code: "confirmation-required",
          message: "Confirmation de publication requise.",
        },
      ],
    });
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(actionResult.revalidationPaths).toEqual([]);
  });
});

describe("errors", () => {
  it("serializes esc publication errors without exposing internals", async () => {
    const error = new EscPublicationError("slug-conflict", "Slug ESC indisponible.");
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(escParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "esc",
      providerProductId: "provider-product-esc",
      formData: formData(),
      lifecycleService,
      evaluationService: createEvaluationService().service,
    });
    expect(result.state).toMatchObject({
      kind: "error", category: "esc", code: "slug-conflict",
    });
    expect(JSON.stringify(result.state)).not.toContain("stack");
  });

  it("serializes form errors with their safe issues", async () => {
    parserMocks.parse.mockImplementation(() => {
      throw new ProviderProductComponentPublicationFormError(
        "invalid-form-data",
        "Formulaire invalide.",
        [{ field: "slug", code: "invalid-value", message: "Valeur invalide." }],
      );
    });

    const result = await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService: createLifecycleService(),
      evaluationService: createEvaluationService().service,
    });

    expect(result.state).toEqual({
      kind: "error",
      category: undefined,
      code: "invalid-form-data",
      message: "Formulaire invalide.",
      issues: [
        { field: "slug", code: "invalid-value", message: "Valeur invalide." },
      ],
    });
  });

  it("serializes invalid registry categories", async () => {
    parserMocks.parse.mockImplementation(() => {
      throw new ComponentPublicationRegistryError(
        "invalid-category",
        "Categorie de publication invalide.",
      );
    });

    const result = await executeProviderProductComponentPublicationAction({
      category: "secret-category",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService: createLifecycleService(),
      evaluationService: createEvaluationService().service,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      code: "invalid-category",
      message: "Categorie de publication invalide.",
    });
  });

  it("serializes unavailable registry categories", async () => {
    parserMocks.parse.mockImplementation(() => {
      throw new ComponentPublicationRegistryError(
        "publication-unavailable",
        "Publication indisponible pour cette categorie.",
      );
    });

    const result = await executeProviderProductComponentPublicationAction({
      category: "esc",
      providerProductId: "provider-product-esc",
      formData: formData(),
      lifecycleService: createLifecycleService(),
      evaluationService: createEvaluationService().service,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      code: "publication-unavailable",
    });
  });

  it("serializes frame publication errors", async () => {
    const error = new FramePublicationError("quality-blocked", "Frame bloquee.");
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(frameParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService,
      evaluationService: createEvaluationService().service,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      category: "frame",
      code: "quality-blocked",
      message: "Frame bloquee.",
    });
  });

  it("serializes nominal battery errors without exposing internals", async () => {
    const error = new BatteryPublicationError(
      "repository-error",
      "Publication batterie impossible.",
    );
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(batteryParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "battery",
      providerProductId: "provider-product-battery",
      formData: formData(),
      lifecycleService,
      evaluationService: createEvaluationService().service,
    });

    expect(result.state).toEqual({
      kind: "error",
      category: "battery",
      code: "repository-error",
      message: "Publication batterie impossible.",
      issues: [],
    });
    expect(result.state).not.toHaveProperty("stack");
  });

  it("serializes motor publication errors", async () => {
    const error = new MotorPublicationError("slug-conflict", "Slug indisponible.");
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(motorParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "motor",
      providerProductId: "provider-product-motor",
      formData: formData(),
      lifecycleService,
      evaluationService: createEvaluationService().service,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      category: "motor",
      code: "slug-conflict",
    });
  });

  it("serializes propeller publication errors", async () => {
    const error = new PropellerPublicationError(
      "publication-not-ready",
      "Publication incomplete.",
    );
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(propellerParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "propeller",
      providerProductId: "provider-product-propeller",
      formData: formData(),
      lifecycleService,
      evaluationService: createEvaluationService().service,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      category: "propeller",
      code: "publication-not-ready",
    });
  });

  it("returns plain serializable registry error state", async () => {
    const error = new ComponentPublicationRegistryError(
      "publication-unavailable",
      "Publication indisponible pour cette categorie.",
    );
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(frameParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService,
      evaluationService: createEvaluationService().service,
    });

    expect(result.state).not.toBeInstanceOf(Error);
    expect(result.state).not.toHaveProperty("stack");
    expect(result.state).not.toHaveProperty("cause");
    expect(result.state).toMatchObject({
      kind: "error",
      code: "publication-unavailable",
    });
  });

  it("sanitizes unknown errors without exposing their message", async () => {
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(frameParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(
      new Error("postgres://user:secret@remote.example/db SELECT private"),
    );

    const result = await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService,
      evaluationService: createEvaluationService().service,
    });
    const serialized = JSON.stringify(result.state);

    expect(result.state).toMatchObject({
      kind: "error",
      code: "publication-failed",
      message: "Publication du composant impossible pour le moment.",
    });
    expect(serialized).not.toContain("postgres://");
    expect(serialized).not.toContain("SELECT");
  });
});

describe("revalidation", () => {
  it("uses the server flight controller slug for every correlated path", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "flight-controller",
      providerProductId: "provider-product-fc",
      result: flightControllerResult,
    });

    expect(paths).toContain("/builder/select/flight-controller");
    expect(paths).toContain(
      "/builder/components/flight-controller/server-flight-controller-slug",
    );
    expect(paths).toContain("/review/provider-product-fc/publication");
    expect(paths.join("\n")).not.toContain("client-flight-controller-slug");
  });

  it("uses only the esc slug returned by the lifecycle", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "esc",
      providerProductId: "provider-product-esc",
      result: escResult,
    });
    expect(paths).toContain("/builder/select/esc");
    expect(paths).toContain("/builder/components/esc/server-esc-slug");
    expect(paths.join("\n")).not.toContain("client-esc-slug");
  });

  it("uses the battery slug returned by the lifecycle", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "battery",
      providerProductId: "provider-product-battery",
      result: batteryResult,
    });

    expect(paths).toContain("/builder/select/battery");
    expect(paths).toContain(
      "/builder/components/battery/server-battery-slug",
    );
    expect(paths.join("\n")).not.toContain("client-battery-slug");
  });

  it("includes the common historical paths", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "frame",
      providerProductId: "provider-product-frame",
      result: frameResult,
    });

    expect(paths).toEqual(expect.arrayContaining(["/components", "/components/frame"]));
  });

  it("includes the builder category selection path", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "motor",
      providerProductId: "provider-product-motor",
      result: motorResult,
    });

    expect(paths).toContain("/builder/select/motor");
  });

  it("includes the provider product review path", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "propeller",
      providerProductId: "provider-product-propeller",
      result: propellerResult,
    });

    expect(paths).toContain("/review/provider-product-propeller");
  });

  it("includes the provider product publication path", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "frame",
      providerProductId: "provider-product-frame",
      result: frameResult,
    });

    expect(paths).toContain(
      "/review/provider-product-frame/publication",
    );
  });

  it("uses frame and motor slug for public detail paths", () => {
    const framePaths =
      createProviderProductComponentPublicationRevalidationPaths({
        category: "frame",
        providerProductId: "provider-product-frame",
        result: frameResult,
      });
    const motorPaths =
      createProviderProductComponentPublicationRevalidationPaths({
        category: "motor",
        providerProductId: "provider-product-motor",
        result: motorResult,
      });

    expect(framePaths).toContain("/builder/components/frame/frame-slug");
    expect(motorPaths).toContain("/builder/components/motor/motor-slug");
  });

  it("uses propeller publicComponentSlug and deduplicates paths", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "propeller",
      providerProductId: "provider-product-propeller",
      result: propellerResult,
    });

    expect(paths).toContain(
      "/builder/components/propeller/propeller-slug",
    );
    expect(new Set(paths).size).toBe(paths.length);
  });
});

describe("preview evaluation contracts and dependencies", () => {
  it("requires both parsedForm and evaluation in validated preview states", () => {
    type FramePreview = Extract<
      ProviderProductComponentPublicationPreviewActionState,
      { category: "frame" }
    >;

    expectTypeOf<
      IsAssignable<Omit<FramePreview, "parsedForm">, FramePreview>
    >().toEqualTypeOf<false>();
    expectTypeOf<
      IsAssignable<Omit<FramePreview, "evaluation">, FramePreview>
    >().toEqualTypeOf<false>();
  });

  it("correlates the frame preview evaluation result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewActionState,
        { category: "frame" }
      >["evaluation"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"frame">
    >();
  });

  it("correlates the motor preview evaluation result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewActionState,
        { category: "motor" }
      >["evaluation"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"motor">
    >();
  });

  it("correlates the propeller preview evaluation result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewActionState,
        { category: "propeller" }
      >["evaluation"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"propeller">
    >();
  });

  it("depends on the exact public evaluation service", () => {
    expectTypeOf<
      ExecuteProviderProductComponentPublicationActionInput["evaluationService"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationService
    >();
  });

  it("keeps preview state free of repository, Sql, and runtime", () => {
    type Forbidden = "repository" | "sql" | "runtime";
    type PreviewKeys =
      keyof ProviderProductComponentPublicationPreviewActionState;

    expectTypeOf<
      Extract<Forbidden, PreviewKeys>
    >().toEqualTypeOf<never>();
  });
});

describe("real preview evaluation flow", () => {
  it("parses a valid preview with the server arguments", async () => {
    const parsed = {
      ...frameParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const lifecycleService = createLifecycleService();
    const evaluation = createEvaluationService();
    const submittedFormData = formData();
    parserMocks.parse.mockReturnValue(parsed);

    await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: submittedFormData,
      lifecycleService,
      evaluationService: evaluation.service,
    });

    expect(parserMocks.parse).toHaveBeenCalledWith({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: submittedFormData,
    });
  });

  it("evaluates a preview exactly once", async () => {
    const parsed = {
      ...motorParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { evaluators } = await execute(parsed, motorResult);

    expect(evaluators.motor).toHaveBeenCalledTimes(1);
    expect(evaluators.frame).not.toHaveBeenCalled();
    expect(evaluators.propeller).not.toHaveBeenCalled();
  });

  it("passes the exact server-selected category to evaluation", async () => {
    const parsed = {
      ...propellerParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { evaluators } = await execute(parsed, propellerResult);

    expect(evaluators.propeller).toHaveBeenCalledWith(
      expect.objectContaining({ category: "propeller" }),
    );
  });

  it("passes parsedForm to evaluation by identity", async () => {
    const parsed = {
      ...frameParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { evaluators } = await execute(parsed, frameResult);

    expect(
      vi.mocked(evaluators.frame).mock.calls[0]?.[0].parsedForm,
    ).toBe(parsed);
  });

  it("does not require confirmation for preview evaluation", async () => {
    const parsed = {
      ...motorParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult, evaluators } = await execute(
      parsed,
      motorResult,
    );

    expect(evaluators.motor).toHaveBeenCalledTimes(1);
    expect(actionResult.state.kind).toBe("validated-preview");
  });

  it("never calls the lifecycle during preview evaluation", async () => {
    const parsed = {
      ...propellerParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { lifecycleService } = await execute(
      parsed,
      propellerResult,
    );

    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("returns the exact evaluation by identity", async () => {
    const parsed = {
      ...frameParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult } = await execute(parsed, frameResult);

    expect(
      actionResult.state.kind === "validated-preview"
        ? actionResult.state.evaluation
        : null,
    ).toBe(frameEvaluation);
  });

  it("returns no revalidation path for evaluated previews", async () => {
    const parsed = {
      ...motorParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult } = await execute(parsed, motorResult);

    expect(actionResult.revalidationPaths).toEqual([]);
  });
});

describe("publication flow without preview evaluation", () => {
  it("does not evaluate before publishing", async () => {
    const { evaluators } = await execute(frameParsed, frameResult);

    expect(evaluators.frame).not.toHaveBeenCalled();
    expect(evaluators.motor).not.toHaveBeenCalled();
    expect(evaluators.propeller).not.toHaveBeenCalled();
  });

  it("still requires explicit publication confirmation", async () => {
    const parsed = { ...motorParsed, confirmed: false };
    const { actionResult, evaluators, lifecycleService } =
      await execute(parsed, motorResult);

    expect(actionResult.state).toMatchObject({
      kind: "error",
      code: "confirmation-required",
    });
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(evaluators.motor).not.toHaveBeenCalled();
  });

  it("calls the lifecycle exactly once for publish", async () => {
    const { lifecycleService } = await execute(
      propellerParsed,
      propellerResult,
    );

    expect(lifecycleService.executePublication).toHaveBeenCalledTimes(1);
  });

  it("passes historical executionArguments by identity", async () => {
    const { lifecycleService } = await execute(
      motorParsed,
      motorResult,
    );
    const request =
      vi.mocked(lifecycleService.executePublication).mock.calls[0]?.[0];

    expect(request?.executionArguments).toBe(
      motorParsed.executionArguments,
    );
  });

  it("preserves the exact published result", async () => {
    const { actionResult } = await execute(frameParsed, frameResult);

    expect(
      actionResult.state.kind === "published"
        ? actionResult.state.result
        : null,
    ).toBe(frameResult);
  });

  it("preserves the historical publication revalidation paths", async () => {
    const { actionResult } = await execute(
      propellerParsed,
      propellerResult,
    );

    expect(actionResult.revalidationPaths).toEqual(
      createProviderProductComponentPublicationRevalidationPaths({
        category: "propeller",
        providerProductId: "provider-product-propeller",
        result: propellerResult,
      }),
    );
  });
});

describe("preview evaluation error sanitation", () => {
  it("maps a nominal evaluation error to the historical safe state", async () => {
    const error = new FramePublicationError(
      "quality-blocked",
      "Frame bloquee.",
    );
    const parsed = {
      ...frameParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const evaluation = createEvaluationService();
    vi.mocked(evaluation.evaluators.frame).mockRejectedValue(error);
    parserMocks.parse.mockReturnValue(parsed);

    const result =
      await executeProviderProductComponentPublicationAction({
        category: "frame",
        providerProductId: "provider-product-frame",
        formData: formData(),
        lifecycleService: createLifecycleService(),
        evaluationService: evaluation.service,
      });

    expect(result.state).toEqual({
      kind: "error",
      category: "frame",
      code: "quality-blocked",
      message: "Frame bloquee.",
      issues: [],
    });
  });

  it("uses the generic message for an unknown evaluation error", async () => {
    const parsed = {
      ...motorParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const evaluation = createEvaluationService();
    vi.mocked(evaluation.evaluators.motor).mockRejectedValue(
      new Error("internal evaluation failure"),
    );
    parserMocks.parse.mockReturnValue(parsed);

    const result =
      await executeProviderProductComponentPublicationAction({
        category: "motor",
        providerProductId: "provider-product-motor",
        formData: formData(),
        lifecycleService: createLifecycleService(),
        evaluationService: evaluation.service,
      });

    expect(result.state).toMatchObject({
      kind: "error",
      code: "publication-failed",
      message: "Publication du composant impossible pour le moment.",
    });
  });

  it("does not expose a raw evaluation error message", async () => {
    const secret =
      "postgres://evaluation-user:secret@example.test/db SELECT private";
    const parsed = {
      ...propellerParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const evaluation = createEvaluationService();
    vi.mocked(evaluation.evaluators.propeller).mockRejectedValue(
      new Error(secret),
    );
    parserMocks.parse.mockReturnValue(parsed);

    const result =
      await executeProviderProductComponentPublicationAction({
        category: "propeller",
        providerProductId: "provider-product-propeller",
        formData: formData(),
        lifecycleService: createLifecycleService(),
        evaluationService: evaluation.service,
      });

    expect(JSON.stringify(result.state)).not.toContain(secret);
    expect(result.state).not.toHaveProperty("stack");
  });

  it("does not call the lifecycle after a preview evaluation error", async () => {
    const parsed = {
      ...frameParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const lifecycleService = createLifecycleService();
    const evaluation = createEvaluationService();
    vi.mocked(evaluation.evaluators.frame).mockRejectedValue(
      new Error("evaluation failed"),
    );
    parserMocks.parse.mockReturnValue(parsed);

    await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService,
      evaluationService: evaluation.service,
    });

    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("returns no revalidation after a preview evaluation error", async () => {
    const parsed = {
      ...motorParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const evaluation = createEvaluationService();
    vi.mocked(evaluation.evaluators.motor).mockRejectedValue(
      new Error("evaluation failed"),
    );
    parserMocks.parse.mockReturnValue(parsed);

    const result =
      await executeProviderProductComponentPublicationAction({
        category: "motor",
        providerProductId: "provider-product-motor",
        formData: formData(),
        lifecycleService: createLifecycleService(),
        evaluationService: evaluation.service,
      });

    expect(result.revalidationPaths).toEqual([]);
  });

  it("keeps publish error sanitation unchanged", async () => {
    const lifecycleService = createLifecycleService();
    const evaluation = createEvaluationService();
    parserMocks.parse.mockReturnValue(propellerParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(
      new PropellerPublicationError(
        "publication-not-ready",
        "Publication incomplete.",
      ),
    );

    const result =
      await executeProviderProductComponentPublicationAction({
        category: "propeller",
        providerProductId: "provider-product-propeller",
        formData: formData(),
        lifecycleService,
        evaluationService: evaluation.service,
      });

    expect(result.state).toMatchObject({
      kind: "error",
      category: "propeller",
      code: "publication-not-ready",
    });
    expect(evaluation.evaluators.propeller).not.toHaveBeenCalled();
  });
});
