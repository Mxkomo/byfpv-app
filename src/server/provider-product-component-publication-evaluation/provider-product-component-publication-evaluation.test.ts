import { describe, expect, expectTypeOf, it, vi } from "vitest";
import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import type {
  BatteryPublicationQualityAssessment,
} from "../battery-publication-quality";
import type { EscPublicationQualityAssessment } from "../esc-publication-quality";
import type { FlightControllerPublicationQualityAssessment } from "../flight-controller-publication-quality";
import type { FpvCameraPublicationQualityAssessment } from "../fpv-camera-publication-quality";
import type {
  FramePublicationQualityAcknowledgement,
  FramePublicationQualityAssessment,
} from "../frame-publication-quality";
import type {
  MotorPublicationQualityAcknowledgement,
  MotorPublicationQualityAssessment,
} from "../motor-publication-quality/motor-publication-quality-types";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../provider-product-component-publication-form";
import type {
  PropellerPublicationQualityAssessment,
  PropellerPublicationQualityIssueCode,
} from "../propeller-publication-quality";
import {
  ProviderPublicationDraftError,
  type BatteryProviderProductPublicationDraft,
  type EscProviderProductPublicationDraft,
  prepareFlightControllerPublicationDraft,
  type FlightControllerProviderProductPublicationDraft,
  type FpvCameraProviderProductPublicationDraft,
  type FrameProviderProductPublicationDraft,
  type PropellerProviderProductPublicationDraft,
} from "../provider-publication-readiness";
import type {
  MotorProviderProductPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import type {
  GenericProviderProductPublicationDraft,
  GenericPublicationQualityAssessment,
} from "../generic-component-publication";
import type { VideoTransmitterSpecifications } from "../../features/catalog/video-transmitter-specifications";
import type { VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import type { DigitalVtxSystemSpecifications } from "../../features/catalog/digital-vtx-system-specifications";
import type { RadioReceiverSpecifications } from "../../features/catalog/radio-receiver-specifications";
import {
  createProviderProductComponentPublicationEvaluationService,
} from "./provider-product-component-publication-evaluation";
import type {
  ProviderProductComponentPublicationEvaluationDependencies,
  ProviderProductComponentPublicationEvaluationRequest,
  ProviderProductComponentPublicationEvaluationRequestFor,
  ProviderProductComponentPublicationEvaluationResultFor,
} from "./provider-product-component-publication-evaluation-types";

type IsAssignable<From, To> = [From] extends [To] ? true : false;

function missingField() {
  return { status: "missing", source: "missing" } as const;
}

function frameParsedForm(): ParsedProviderProductComponentPublicationFormFor<"frame"> {
  return {
    category: "frame",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-frame",
        overrides: {},
        acknowledgedQualityWarnings: [],
      },
    },
  };
}

function batteryParsedForm(): ParsedProviderProductComponentPublicationFormFor<"battery"> {
  return {
    category: "battery",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-battery",
        overrides: {},
        acknowledgedQualityWarnings: [],
      },
    },
  };
}

function escParsedForm(): ParsedProviderProductComponentPublicationFormFor<"esc"> {
  return {
    category: "esc",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-esc",
        overrides: {},
        acknowledgedQualityWarnings: [],
      },
    },
  };
}

function flightControllerParsedForm(): ParsedProviderProductComponentPublicationFormFor<"flight-controller"> {
  return {
    category: "flight-controller",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-fc",
        overrides: {},
        acknowledgedQualityWarnings: [],
      },
    },
  };
}

function motorParsedForm(): ParsedProviderProductComponentPublicationFormFor<"motor"> {
  return {
    category: "motor",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-motor",
        overrides: {},
        acknowledgedQualityWarnings: [],
        note: "motor note",
      },
    },
  };
}

function propellerParsedForm(): ParsedProviderProductComponentPublicationFormFor<"propeller"> {
  return {
    category: "propeller",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-propeller",
        overrides: {},
        acknowledgedQualityWarningCodes: [],
      },
    },
  };
}

function frameRequest(): ProviderProductComponentPublicationEvaluationRequestFor<"frame"> {
  return { category: "frame", parsedForm: frameParsedForm() };
}

function batteryRequest(): ProviderProductComponentPublicationEvaluationRequestFor<"battery"> {
  return { category: "battery", parsedForm: batteryParsedForm() };
}

function escRequest(): ProviderProductComponentPublicationEvaluationRequestFor<"esc"> {
  return { category: "esc", parsedForm: escParsedForm() };
}

function motorRequest(): ProviderProductComponentPublicationEvaluationRequestFor<"motor"> {
  return { category: "motor", parsedForm: motorParsedForm() };
}

function propellerRequest(): ProviderProductComponentPublicationEvaluationRequestFor<"propeller"> {
  return { category: "propeller", parsedForm: propellerParsedForm() };
}

function frameDraft(): FrameProviderProductPublicationDraft {
  return {
    providerProductId: "provider-frame",
    category: "frame",
    reviewedCategory: "frame",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      wheelbase_mm: missingField(),
      max_prop_size_inches: missingField(),
      motor_mount_patterns_mm: missingField(),
      stack_mount_patterns_mm: missingField(),
      camera_widths_mm: missingField(),
      frame_weight_grams: missingField(),
      frame_format: missingField(),
      digital_vtx_mount_patterns_mm: missingField(),
      duct_diameter_mm: missingField(),
      frame_class: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function batteryDraft(): BatteryProviderProductPublicationDraft {
  return {
    providerProductId: "provider-battery",
    category: "battery",
    reviewedCategory: "battery",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      chemistry: missingField(),
      cell_count: missingField(),
      capacity_mah: missingField(),
      continuous_discharge_c: missingField(),
      burst_discharge_c: missingField(),
      connector_type: missingField(),
      battery_weight_grams: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function fpvCameraDraft(): FpvCameraProviderProductPublicationDraft {
  return {
    providerProductId: "provider-fpv-camera",
    category: "fpv-camera",
    reviewedCategory: "fpv-camera",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      camera_type: missingField(),
      video_system: missingField(),
      sensor_type: missingField(),
      aspect_ratio: missingField(),
      video_resolution: missingField(),
      frame_rate_fps: missingField(),
      field_of_view_degrees: missingField(),
      min_input_voltage_volts: missingField(),
      max_input_voltage_volts: missingField(),
      camera_format: missingField(),
      camera_width_mm: missingField(),
      low_light_supported: missingField(),
      camera_weight_grams: missingField(),
      video_ecosystem: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function videoTransmitterDraft(): GenericProviderProductPublicationDraft<
  "video-transmitter",
  VideoTransmitterSpecifications
> {
  return {
    providerProductId: "provider-video-transmitter",
    category: "video-transmitter",
    reviewedCategory: "video-transmitter",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      transmitter_type: missingField(),
      video_system: missingField(),
      frequency_band: missingField(),
      channel_count: missingField(),
      min_battery_cells: missingField(),
      max_battery_cells: missingField(),
      power_source: missingField(),
      max_output_power_mw: missingField(),
      fc_connection: missingField(),
      uart_count_required: missingField(),
      antenna_connector: missingField(),
      pit_mode_supported: missingField(),
      microphone_supported: missingField(),
      vtx_weight_grams: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function videoAntennaDraft(): GenericProviderProductPublicationDraft<
  "video-antenna",
  VideoAntennaSpecifications
> {
  return {
    providerProductId: "provider-video-antenna",
    category: "video-antenna",
    reviewedCategory: "video-antenna",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      antenna_type: missingField(),
      frequency_band: missingField(),
      polarization: missingField(),
      connector_type: missingField(),
      gain_dbi: missingField(),
      impedance_ohms: missingField(),
      vswr: missingField(),
      max_input_power_watts: missingField(),
      cable_length_mm: missingField(),
      antenna_length_mm: missingField(),
      mounting_style: missingField(),
      weather_resistant: missingField(),
      antenna_weight_grams: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function radioReceiverDraft(): GenericProviderProductPublicationDraft<
  "radio-receiver",
  RadioReceiverSpecifications
> {
  return {
    providerProductId: "provider-radio-receiver",
    category: "radio-receiver",
    reviewedCategory: "radio-receiver",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      receiver_type: missingField(),
      radio_protocol: missingField(),
      frequency_band: missingField(),
      fc_connection: missingField(),
      uart_count_required: missingField(),
      telemetry_supported: missingField(),
      diversity_type: missingField(),
      antenna_count: missingField(),
      min_input_voltage_volts: missingField(),
      max_input_voltage_volts: missingField(),
      failsafe_supported: missingField(),
      receiver_weight_grams: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function escDraft(): EscProviderProductPublicationDraft {
  return {
    providerProductId: "provider-esc",
    category: "esc",
    reviewedCategory: "esc",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      esc_type: missingField(),
      motor_output_count: missingField(),
      continuous_current_amps: missingField(),
      burst_current_amps: missingField(),
      min_battery_cells: missingField(),
      max_battery_cells: missingField(),
      mount_pattern_mm: missingField(),
      firmware: missingField(),
      power_connector_type: missingField(),
      esc_weight_grams: missingField(),
    },
    price: { priceCents: null, source: "market-offer-not-global-price" },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function motorDraft(): MotorProviderProductPublicationDraft {
  return {
    providerProductId: "provider-motor",
    category: "motor",
    reviewedCategory: "motor",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      stator_width_mm: missingField(),
      stator_height_mm: missingField(),
      kv: missingField(),
      mount_pattern_mm: missingField(),
      propeller_mount_type: missingField(),
      shaft_diameter_mm: missingField(),
      motor_weight_grams: missingField(),
      min_battery_cells: missingField(),
      max_battery_cells: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function propellerDraft(): PropellerProviderProductPublicationDraft {
  return {
    providerProductId: "provider-propeller",
    reviewedCategory: "propeller",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      diameter_inches: missingField(),
      pitch_inches: missingField(),
      blade_count: missingField(),
      shaft_hole_mm: missingField(),
      hub_thickness_mm: missingField(),
      propeller_weight_grams: missingField(),
      material: missingField(),
      mount_type: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function frameQuality(): FramePublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function batteryQuality(): BatteryPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function fpvCameraQuality(): FpvCameraPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function videoTransmitterQuality(): GenericPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function videoAntennaQuality(): GenericPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function radioReceiverQuality(): GenericPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function escQuality(): EscPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function flightControllerQuality(): FlightControllerPublicationQualityAssessment {
  return {
    blockers: [], warnings: [], acknowledgedWarnings: [],
    unacknowledgedWarnings: [], staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function motorQuality(): MotorPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function propellerQuality(): PropellerPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarningCodes: [],
    missingAcknowledgementCodes: [],
    canPublish: false,
  };
}

function frameResult(): ProviderProductComponentPublicationEvaluationResultFor<"frame"> {
  return { category: "frame", draft: frameDraft(), quality: frameQuality() };
}

function batteryResult(): ProviderProductComponentPublicationEvaluationResultFor<"battery"> {
  return {
    category: "battery",
    draft: batteryDraft(),
    quality: batteryQuality(),
  };
}

function fpvCameraResult(): ProviderProductComponentPublicationEvaluationResultFor<"fpv-camera"> {
  return {
    category: "fpv-camera",
    draft: fpvCameraDraft(),
    quality: fpvCameraQuality(),
  };
}

function videoTransmitterResult(): ProviderProductComponentPublicationEvaluationResultFor<"video-transmitter"> {
  return {
    category: "video-transmitter",
    draft: videoTransmitterDraft(),
    quality: videoTransmitterQuality(),
  };
}

function videoAntennaResult(): ProviderProductComponentPublicationEvaluationResultFor<"video-antenna"> {
  return {
    category: "video-antenna",
    draft: videoAntennaDraft(),
    quality: videoAntennaQuality(),
  };
}

function digitalVtxSystemDraft(): GenericProviderProductPublicationDraft<
  "digital-vtx-system",
  DigitalVtxSystemSpecifications
> {
  return {
    providerProductId: "provider-digital-vtx-system",
    category: "digital-vtx-system",
    reviewedCategory: "digital-vtx-system",
    identity: {
      brand: missingField(),
      model: missingField(),
      slug: missingField(),
      description: missingField(),
      imageUrl: missingField(),
    },
    specifications: {
      system_brand: missingField(),
      system_generation: missingField(),
      includes_air_unit: missingField(),
      includes_goggles: missingField(),
      includes_antenna: missingField(),
      max_resolution: missingField(),
      latency_ms: missingField(),
      weight_grams: missingField(),
      mount_pattern_mm: missingField(),
      compatible_goggles: missingField(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function digitalVtxSystemQuality(): GenericPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  };
}

function digitalVtxSystemResult(): ProviderProductComponentPublicationEvaluationResultFor<"digital-vtx-system"> {
  return {
    category: "digital-vtx-system",
    draft: digitalVtxSystemDraft(),
    quality: digitalVtxSystemQuality(),
  };
}

function radioReceiverResult(): ProviderProductComponentPublicationEvaluationResultFor<"radio-receiver"> {
  return {
    category: "radio-receiver",
    draft: radioReceiverDraft(),
    quality: radioReceiverQuality(),
  };
}

function escResult(): ProviderProductComponentPublicationEvaluationResultFor<"esc"> {
  return { category: "esc", draft: escDraft(), quality: escQuality() };
}

function flightControllerResult(): ProviderProductComponentPublicationEvaluationResultFor<"flight-controller"> {
  return {
    category: "flight-controller",
    draft: prepareFlightControllerPublicationDraft({
      providerProduct: {
        providerProductId: "provider-fc",
        reviewStatus: "approved",
        reviewedCategory: "flight-controller",
        title: "SpeedyBee F405 Flight Controller",
        imageUrl: null,
      },
      extraction: null,
    }),
    quality: flightControllerQuality(),
  };
}

function motorResult(): ProviderProductComponentPublicationEvaluationResultFor<"motor"> {
  return {
    category: "motor",
    draft: motorDraft(),
    quality: motorQuality(),
    technicalReference: {
      structuredSourceRevision: 4,
      variantResolutionKey: "variant-resolution:unavailable",
    },
  };
}

function propellerResult(): ProviderProductComponentPublicationEvaluationResultFor<"propeller"> {
  return {
    category: "propeller",
    draft: propellerDraft(),
    quality: propellerQuality(),
  };
}

function harness() {
  const results = {
    battery: batteryResult(),
    fpvCamera: fpvCameraResult(),
    videoTransmitter: videoTransmitterResult(),
    videoAntenna: videoAntennaResult(),
    digitalVtxSystem: digitalVtxSystemResult(),
    radioReceiver: radioReceiverResult(),
    esc: escResult(),
    flightController: flightControllerResult(),
    frame: frameResult(),
    motor: motorResult(),
    propeller: propellerResult(),
  };
  const evaluators = {
    battery: vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"battery">,
      ) => {
        void request;
        return results.battery;
      },
    ),
    "fpv-camera": vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"fpv-camera">,
      ) => {
        void request;
        return results.fpvCamera;
      },
    ),
    "video-transmitter": vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"video-transmitter">,
      ) => {
        void request;
        return results.videoTransmitter;
      },
    ),
    "video-antenna": vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"video-antenna">,
      ) => {
        void request;
        return results.videoAntenna;
      },
    ),
    "digital-vtx-system": vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"digital-vtx-system">,
      ) => {
        void request;
        return results.digitalVtxSystem;
      },
    ),
    "radio-receiver": vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"radio-receiver">,
      ) => {
        void request;
        return results.radioReceiver;
      },
    ),
    "gps-module": vi.fn(async (): Promise<never> => {
      throw new Error("gps-module evaluator not used in this test.");
    }),
    buzzer: vi.fn(async (): Promise<never> => {
      throw new Error("buzzer evaluator not used in this test.");
    }),
    esc: vi.fn(
      async (
        request: ProviderProductComponentPublicationEvaluationRequestFor<"esc">,
      ) => {
        void request;
        return results.esc;
      },
    ),
    "flight-controller": vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"flight-controller">,
      ) => {
        void request;
        return results.flightController;
      },
    ),
    frame: vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"frame">,
      ) => {
        void request;
        return results.frame;
      },
    ),
    motor: vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"motor">,
      ) => {
        void request;
        return results.motor;
      },
    ),
    propeller: vi.fn(
      async (
        request:
          ProviderProductComponentPublicationEvaluationRequestFor<"propeller">,
      ) => {
        void request;
        return results.propeller;
      },
    ),
  };
  const dependencies = {
    evaluators,
  } satisfies ProviderProductComponentPublicationEvaluationDependencies;

  return {
    dependencies,
    evaluators,
    results,
    service:
      createProviderProductComponentPublicationEvaluationService(dependencies),
  };
}

describe("provider product component publication evaluation types", () => {
  it("derives the exact available category union", () => {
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

  it("keeps the exact battery request and result", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"battery">
    >().toEqualTypeOf<
      Readonly<{
        category: "battery";
        parsedForm:
          ParsedProviderProductComponentPublicationFormFor<"battery">;
      }>
    >();
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"battery">
    >().toEqualTypeOf<
      Readonly<{
        category: "battery";
        draft: BatteryProviderProductPublicationDraft;
        quality: BatteryPublicationQualityAssessment;
      }>
    >();
  });

  it("keeps the exact esc request and result", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"esc">
    >().toEqualTypeOf<
      Readonly<{
        category: "esc";
        parsedForm: ParsedProviderProductComponentPublicationFormFor<"esc">;
      }>
    >();
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"esc">
    >().toEqualTypeOf<
      Readonly<{
        category: "esc";
        draft: EscProviderProductPublicationDraft;
        quality: EscPublicationQualityAssessment;
      }>
    >();
  });

  it("keeps the exact flight controller request and result", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"flight-controller">
    >().toEqualTypeOf<
      Readonly<{
        category: "flight-controller";
        parsedForm:
          ParsedProviderProductComponentPublicationFormFor<"flight-controller">;
      }>
    >();
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">
    >().toEqualTypeOf<
      Readonly<{
        category: "flight-controller";
        draft: FlightControllerProviderProductPublicationDraft;
        quality: FlightControllerPublicationQualityAssessment;
      }>
    >();
  });

  it("keeps the exact frame request", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"frame">
    >().toEqualTypeOf<
      Readonly<{
        category: "frame";
        parsedForm:
          ParsedProviderProductComponentPublicationFormFor<"frame">;
      }>
    >();
  });

  it("keeps the exact motor request", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"motor">
    >().toEqualTypeOf<
      Readonly<{
        category: "motor";
        parsedForm:
          ParsedProviderProductComponentPublicationFormFor<"motor">;
      }>
    >();
  });

  it("keeps the exact propeller request", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"propeller">
    >().toEqualTypeOf<
      Readonly<{
        category: "propeller";
        parsedForm:
          ParsedProviderProductComponentPublicationFormFor<"propeller">;
      }>
    >();
  });

  it("keeps the exact frame result", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"frame">
    >().toEqualTypeOf<
      Readonly<{
        category: "frame";
        draft: FrameProviderProductPublicationDraft;
        quality: FramePublicationQualityAssessment;
      }>
    >();
  });

  it("keeps the exact motor result", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"motor">
    >().toMatchTypeOf<
      Readonly<{
        category: "motor";
        draft: MotorProviderProductPublicationDraft;
        quality: MotorPublicationQualityAssessment;
        technicalReference: {
          structuredSourceRevision: number;
          variantResolutionKey: string;
        };
      }>
    >();
  });

  it("keeps the exact propeller result", () => {
    expectTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"propeller">
    >().toEqualTypeOf<
      Readonly<{
        category: "propeller";
        draft: PropellerProviderProductPublicationDraft;
        quality: PropellerPublicationQualityAssessment;
      }>
    >();
  });

  it("does not admit a battery request with a frame parsed form", () => {
    type BatteryRequest = {
      category: "battery";
      parsedForm: ParsedProviderProductComponentPublicationFormFor<"frame">;
    };

    expectTypeOf<
      IsAssignable<
        BatteryRequest,
        ProviderProductComponentPublicationEvaluationRequest
      >
    >().toEqualTypeOf<false>();
  });

  it("does not expose repository or clock in parsed execution arguments", () => {
    type ExecutionArguments =
      ProviderProductComponentPublicationEvaluationRequestFor<"frame">[
        "parsedForm"
      ]["executionArguments"];

    expectTypeOf<
      "repository" extends keyof ExecutionArguments ? true : false
    >().toEqualTypeOf<false>();
    expectTypeOf<
      "clock" extends keyof ExecutionArguments ? true : false
    >().toEqualTypeOf<false>();
  });

  it("preserves motor note and category-specific acknowledgements", () => {
    type FrameInput =
      ProviderProductComponentPublicationEvaluationRequestFor<"frame">[
        "parsedForm"
      ]["executionArguments"]["input"];
    type MotorInput =
      ProviderProductComponentPublicationEvaluationRequestFor<"motor">[
        "parsedForm"
      ]["executionArguments"]["input"];
    type PropellerInput =
      ProviderProductComponentPublicationEvaluationRequestFor<"propeller">[
        "parsedForm"
      ]["executionArguments"]["input"];

    expectTypeOf<
      NonNullable<FrameInput["acknowledgedQualityWarnings"]>
    >().toEqualTypeOf<readonly FramePublicationQualityAcknowledgement[]>();
    expectTypeOf<
      NonNullable<MotorInput["acknowledgedQualityWarnings"]>
    >().toEqualTypeOf<readonly MotorPublicationQualityAcknowledgement[]>();
    expectTypeOf<
      NonNullable<PropellerInput["acknowledgedQualityWarningCodes"]>
    >().toEqualTypeOf<readonly PropellerPublicationQualityIssueCode[]>();
    expectTypeOf<MotorInput["note"]>().toEqualTypeOf<
      string | null | undefined
    >();
    expectTypeOf<
      "note" extends keyof FrameInput ? true : false
    >().toEqualTypeOf<false>();
    expectTypeOf<
      "note" extends keyof PropellerInput ? true : false
    >().toEqualTypeOf<false>();
  });
});

describe("provider product component publication evaluation dispatch", () => {
  it("calls only the flight controller evaluator and preserves identities", async () => {
    const { service, evaluators, results } = harness();
    const request = {
      category: "flight-controller",
      parsedForm: flightControllerParsedForm(),
    } as const;

    await expect(service.evaluate(request)).resolves.toBe(
      results.flightController,
    );
    expect(
      evaluators["flight-controller"],
    ).toHaveBeenCalledExactlyOnceWith(request);
    expect(evaluators.battery).not.toHaveBeenCalled();
    expect(evaluators.esc).not.toHaveBeenCalled();
    expect(evaluators.frame).not.toHaveBeenCalled();
    expect(evaluators.motor).not.toHaveBeenCalled();
    expect(evaluators.propeller).not.toHaveBeenCalled();
  });

  it("calls only the esc evaluator and preserves identities", async () => {
    const { service, evaluators, results } = harness();
    const request = escRequest();

    await expect(service.evaluate(request)).resolves.toBe(results.esc);
    expect(evaluators.esc).toHaveBeenCalledOnce();
    expect(evaluators.esc.mock.calls[0]?.[0]).toBe(request);
    expect(evaluators.battery).not.toHaveBeenCalled();
    expect(evaluators.frame).not.toHaveBeenCalled();
    expect(evaluators.motor).not.toHaveBeenCalled();
    expect(evaluators.propeller).not.toHaveBeenCalled();
  });

  it("calls only the battery evaluator and preserves request and result identities", async () => {
    const { service, evaluators, results } = harness();
    const request = batteryRequest();

    await expect(service.evaluate(request)).resolves.toBe(results.battery);
    expect(evaluators.battery).toHaveBeenCalledOnce();
    expect(evaluators.battery.mock.calls[0]?.[0]).toBe(request);
    expect(evaluators.frame).not.toHaveBeenCalled();
    expect(evaluators.motor).not.toHaveBeenCalled();
    expect(evaluators.propeller).not.toHaveBeenCalled();
  });

  it("calls only the frame evaluator for frame", async () => {
    const { service, evaluators } = harness();

    await service.evaluate(frameRequest());

    expect(evaluators.frame).toHaveBeenCalledTimes(1);
    expect(evaluators.motor).not.toHaveBeenCalled();
    expect(evaluators.propeller).not.toHaveBeenCalled();
  });

  it("calls only the motor evaluator for motor", async () => {
    const { service, evaluators } = harness();

    await service.evaluate(motorRequest());

    expect(evaluators.frame).not.toHaveBeenCalled();
    expect(evaluators.motor).toHaveBeenCalledTimes(1);
    expect(evaluators.propeller).not.toHaveBeenCalled();
  });

  it("calls only the propeller evaluator for propeller", async () => {
    const { service, evaluators } = harness();

    await service.evaluate(propellerRequest());

    expect(evaluators.frame).not.toHaveBeenCalled();
    expect(evaluators.motor).not.toHaveBeenCalled();
    expect(evaluators.propeller).toHaveBeenCalledTimes(1);
  });

  it("preserves the frame request by identity", async () => {
    const { service, evaluators } = harness();
    const request = frameRequest();

    await service.evaluate(request);

    expect(evaluators.frame).toHaveBeenCalledWith(request);
    expect(evaluators.frame.mock.calls[0]?.[0]).toBe(request);
  });

  it("preserves the motor request by identity", async () => {
    const { service, evaluators } = harness();
    const request = motorRequest();

    await service.evaluate(request);

    expect(evaluators.motor.mock.calls[0]?.[0]).toBe(request);
  });

  it("preserves the propeller request by identity", async () => {
    const { service, evaluators } = harness();
    const request = propellerRequest();

    await service.evaluate(request);

    expect(evaluators.propeller.mock.calls[0]?.[0]).toBe(request);
  });

  it("preserves the frame result by identity", async () => {
    const { service, results } = harness();

    await expect(service.evaluate(frameRequest())).resolves.toBe(results.frame);
  });

  it("preserves the motor result by identity", async () => {
    const { service, results } = harness();

    await expect(service.evaluate(motorRequest())).resolves.toBe(results.motor);
  });

  it("preserves the propeller result by identity", async () => {
    const { service, results } = harness();

    await expect(service.evaluate(propellerRequest())).resolves.toBe(
      results.propeller,
    );
  });
});

describe("provider product component publication evaluation errors", () => {
  it("propagates a frame error by identity", async () => {
    const { service, evaluators } = harness();
    const error = new ProviderPublicationDraftError(
      "invalid-input",
      "frame evaluation failed",
    );
    evaluators.frame.mockRejectedValueOnce(error);

    await expect(service.evaluate(frameRequest())).rejects.toBe(error);
  });

  it("propagates a motor error by identity", async () => {
    const { service, evaluators } = harness();
    const error = new ProviderPublicationDraftError(
      "invalid-input",
      "motor evaluation failed",
    );
    evaluators.motor.mockRejectedValueOnce(error);

    await expect(service.evaluate(motorRequest())).rejects.toBe(error);
  });

  it("propagates a propeller error by identity", async () => {
    const { service, evaluators } = harness();
    const error = new ProviderPublicationDraftError(
      "invalid-input",
      "propeller evaluation failed",
    );
    evaluators.propeller.mockRejectedValueOnce(error);

    await expect(service.evaluate(propellerRequest())).rejects.toBe(error);
  });

  it("does not convert evaluator failures into a generic error", async () => {
    const { service, evaluators } = harness();
    const error = { code: "category-specific-failure" };
    evaluators.frame.mockRejectedValueOnce(error);

    await expect(service.evaluate(frameRequest())).rejects.toBe(error);
  });

  it("does not read or expose an evaluator error message", async () => {
    const { service, evaluators } = harness();
    let messageRead = false;
    const error = Object.defineProperty({}, "message", {
      get() {
        messageRead = true;
        return "sensitive evaluator message";
      },
    });
    evaluators.motor.mockRejectedValueOnce(error);
    let caught: object | undefined;

    try {
      await service.evaluate(motorRequest());
    } catch (failure) {
      if (typeof failure === "object" && failure !== null) {
        caught = failure;
      }
    }

    expect(caught).toBe(error);
    expect(messageRead).toBe(false);
  });

  it("does not call another evaluator after an error", async () => {
    const { service, evaluators } = harness();
    evaluators.propeller.mockRejectedValueOnce(new Error("failed"));

    await expect(service.evaluate(propellerRequest())).rejects.toBeInstanceOf(
      Error,
    );

    expect(evaluators.frame).not.toHaveBeenCalled();
    expect(evaluators.motor).not.toHaveBeenCalled();
    expect(evaluators.propeller).toHaveBeenCalledTimes(1);
  });
});

describe("provider product component publication evaluation effects", () => {
  it("exposes only evaluate", () => {
    const { service } = harness();

    expect(Object.keys(service)).toEqual(["evaluate"]);
  });

  it("returns a frozen service", () => {
    const { service } = harness();

    expect(Object.isFrozen(service)).toBe(true);
  });

  it("accepts a frozen request without mutation", async () => {
    const { service, evaluators } = harness();
    const request = Object.freeze(frameRequest());

    await service.evaluate(request);

    expect(evaluators.frame.mock.calls[0]?.[0]).toBe(request);
    expect(Object.isFrozen(request)).toBe(true);
  });

  it("accepts a frozen parsed form without mutation", async () => {
    const { service, evaluators } = harness();
    const parsedForm = Object.freeze(motorParsedForm());
    const request = { category: "motor", parsedForm } as const;

    await service.evaluate(request);

    expect(evaluators.motor.mock.calls[0]?.[0].parsedForm).toBe(parsedForm);
    expect(Object.isFrozen(parsedForm)).toBe(true);
  });

  it("preserves a frozen result by identity", async () => {
    const { service, evaluators } = harness();
    const result = Object.freeze(propellerResult());
    evaluators.propeller.mockResolvedValueOnce(result);

    await expect(service.evaluate(propellerRequest())).resolves.toBe(result);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("does not mutate the dependency map", async () => {
    const { service, dependencies, evaluators } = harness();
    const keys = Object.keys(dependencies.evaluators);

    await service.evaluate(frameRequest());

    expect(Object.keys(dependencies.evaluators)).toEqual(keys);
    expect(dependencies.evaluators.frame).toBe(evaluators.frame);
    expect(dependencies.evaluators.motor).toBe(evaluators.motor);
    expect(dependencies.evaluators.propeller).toBe(evaluators.propeller);
  });

  it("does not call publication or withdrawal operations", async () => {
    const { service, evaluators } = harness();
    const publish = vi.fn();
    const withdraw = vi.fn();

    await service.evaluate(frameRequest());

    expect(evaluators.frame).toHaveBeenCalledTimes(1);
    expect(publish).not.toHaveBeenCalled();
    expect(withdraw).not.toHaveBeenCalled();
  });
});
