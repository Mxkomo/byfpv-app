import { describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  BatteryPublicationError,
  type BatteryPublicationSource,
} from "../battery-publication";
import type { EscPublicationSource } from "../esc-publication";
import type { FlightControllerPublicationSource } from "../flight-controller-publication";
import type { FpvCameraPublicationSource } from "../fpv-camera-publication";
import type {
  BatteryPublicationQualityAcknowledgement,
  BatteryPublicationQualityAssessment,
} from "../battery-publication-quality";
import type {
  FpvCameraPublicationQualityAssessment,
} from "../fpv-camera-publication-quality";
import type {
  EscPublicationQualityAcknowledgement,
  EscPublicationQualityAssessment,
} from "../esc-publication-quality";
import type {
  FlightControllerPublicationQualityAcknowledgement,
  FlightControllerPublicationQualityAssessment,
} from "../flight-controller-publication-quality";
import type {
  FramePublicationSource,
} from "../frame-publication";
import type {
  FramePublicationQualityAcknowledgement,
  FramePublicationQualityAssessment,
} from "../frame-publication-quality";
import type {
  MotorPublicationQualityAcknowledgement,
  MotorPublicationQualityAssessment,
} from "../motor-publication-quality/motor-publication-quality-types";
import type {
  MotorPublicationSource,
} from "../motor-publication";
import { createMotorPublicationVariantResolutionKey } from "../motor-publication/motor-publication-source";
import type {
  PropellerPublicationQualityAssessment,
} from "../propeller-publication-quality";
import type {
  BatteryProviderProductPublicationDraft,
  EscProviderProductPublicationDraft,
  FlightControllerProviderProductPublicationDraft,
  FpvCameraProviderProductPublicationDraft,
  FrameProviderProductPublicationDraft,
  PropellerProviderProductPublicationDraft,
  PropellerPublicationReadinessDraftSource,
} from "../provider-publication-readiness";
import type {
  MotorProviderProductPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import type { GenericPublicationSource } from "../generic-component-publication";
import type { VideoTransmitterSpecifications } from "../../features/catalog/video-transmitter-specifications";
import type { VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import type { DigitalVtxSystemSpecifications } from "../../features/catalog/digital-vtx-system-specifications";
import type { RadioReceiverSpecifications } from "../../features/catalog/radio-receiver-specifications";
import {
  createProviderProductComponentPublicationEvaluators,
  createPostgresProviderProductComponentPublicationEvaluationService,
} from "./index";
import {
  createProviderProductComponentPublicationEvaluators as createEvaluatorsDirect,
  type ProviderProductComponentPublicationEvaluatorDependencies,
} from "./provider-product-component-publication-evaluators";
import type {
  ProviderProductComponentPublicationEvaluationRequestFor,
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluator,
} from "./provider-product-component-publication-evaluation-types";
import {
  createPostgresProviderProductComponentPublicationEvaluationService as createPostgresDirect,
} from "./postgres-provider-product-component-publication-evaluation";

vi.mock("server-only", () => ({}));

type IsAssignable<From, To> = [From] extends [To] ? true : false;

function missingField() {
  return { status: "missing", source: "missing" } as const;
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
      missingFields: [
        "identity.brand",
        "identity.slug",
        "specifications.continuous_discharge_c",
      ],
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
      missingFields: [
        "identity.brand",
        "identity.slug",
        "specifications.video_system",
      ],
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
      brand: missingField(), model: missingField(), slug: missingField(),
      description: missingField(), imageUrl: missingField(),
    },
    specifications: {
      esc_type: missingField(), motor_output_count: missingField(),
      continuous_current_amps: missingField(), burst_current_amps: missingField(),
      min_battery_cells: missingField(), max_battery_cells: missingField(),
      mount_pattern_mm: missingField(), firmware: missingField(),
      power_connector_type: missingField(), esc_weight_grams: missingField(),
    },
    price: { priceCents: null, source: "market-offer-not-global-price" },
    readiness: {
      status: "incomplete", missingFields: [],
      fieldsRequiringHumanConfirmation: [], lowConfidenceFields: [],
      variantSensitiveFields: [], blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
}

function flightControllerDraft(): FlightControllerProviderProductPublicationDraft {
  return {
    providerProductId: "provider-fc",
    category: "flight-controller",
    reviewedCategory: "flight-controller",
    identity: {
      brand: missingField(), model: missingField(), slug: missingField(),
      description: missingField(), imageUrl: missingField(),
    },
    specifications: {
      controller_type: missingField(), mcu: missingField(), gyro: missingField(),
      uart_count: missingField(), motor_output_count: missingField(),
      min_battery_cells: missingField(), max_battery_cells: missingField(),
      mount_pattern_mm: missingField(), firmware: missingField(),
      has_osd: missingField(), blackbox_storage_mb: missingField(),
      has_barometer: missingField(), fc_weight_grams: missingField(),
      battery_connector: missingField(),
    },
    price: { priceCents: null, source: "market-offer-not-global-price" },
    readiness: {
      status: "incomplete", missingFields: [],
      fieldsRequiringHumanConfirmation: [], lowConfidenceFields: [],
      variantSensitiveFields: [], blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  };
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
    canProceedToPublicationValidation: true,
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

function escQuality(): EscPublicationQualityAssessment {
  return {
    blockers: [], warnings: [], acknowledgedWarnings: [],
    unacknowledgedWarnings: [], staleAcknowledgements: [],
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
    canProceedToPublicationValidation: true,
  };
}

function propellerQuality(): PropellerPublicationQualityAssessment {
  return {
    blockers: [],
    warnings: [],
    acknowledgedWarningCodes: ["missing-propeller-title-signal"],
    missingAcknowledgementCodes: [],
    canPublish: true,
  };
}

function frameSource(): FramePublicationSource {
  return {
    providerProduct: {
      id: "provider-frame",
      reviewStatus: "approved",
      reviewedCategory: "frame",
      title: "ByFPV F225 frame",
      imageUrl: "https://example.test/frame.jpg",
      classification: {
        category: "frame",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "frame",
      specifications: {
        wheelbaseMm: {
          value: 225,
          confidence: "high",
          evidence: "225 mm",
        },
      },
    },
  };
}

function batterySource(): BatteryPublicationSource {
  return {
    providerProduct: {
      id: "provider-battery",
      reviewStatus: "approved",
      reviewedCategory: "battery",
      title: "Tattu R-Line 4S 1300mAh LiPo battery",
      imageUrl: "https://example.test/battery.jpg",
      classification: {
        category: "battery",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "battery",
      specifications: {
        chemistry: {
          value: "lipo",
          confidence: "high",
          evidence: "LiPo",
        },
        cellCount: {
          value: 4,
          confidence: "high",
          evidence: "4S",
        },
        capacityMah: {
          value: 1300,
          confidence: "high",
          evidence: "1300mAh",
        },
      },
    },
  };
}

function fpvCameraSource(): FpvCameraPublicationSource {
  return {
    providerProduct: {
      id: "provider-fpv-camera",
      reviewStatus: "approved",
      reviewedCategory: "fpv-camera",
      title: "Foxeer Razer Mini V3 1200TVL FPV camera",
      imageUrl: "https://example.test/fpv-camera.jpg",
      classification: {
        category: "fpv-camera",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "fpv-camera",
      specifications: {
        videoSystemText: {
          value: "NTSC/PAL",
          confidence: "high",
          evidence: "NTSC/PAL",
        },
      },
    },
  };
}

function videoTransmitterSource(): GenericPublicationSource<
  "video-transmitter",
  VideoTransmitterSpecifications
> {
  return {
    providerProduct: {
      id: "provider-video-transmitter",
      reviewStatus: "approved",
      reviewedCategory: "video-transmitter",
      title: "Rush Tank Solo 5.8GHz VTX",
      imageUrl: "https://example.test/video-transmitter.jpg",
      classification: {
        category: "video-transmitter",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "video-transmitter",
      specifications: {
        videoSystemText: {
          value: "Analog",
          confidence: "high",
          evidence: "Analog",
        },
      },
    },
  };
}

function videoAntennaSource(): GenericPublicationSource<
  "video-antenna",
  VideoAntennaSpecifications
> {
  return {
    providerProduct: {
      id: "provider-video-antenna",
      reviewStatus: "approved",
      reviewedCategory: "video-antenna",
      title: "TrueRC Singularity 5.8GHz Antenna",
      imageUrl: "https://example.test/video-antenna.jpg",
      classification: {
        category: "video-antenna",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "video-antenna",
      specifications: {
        connectorTypeText: {
          value: "MMCX",
          confidence: "high",
          evidence: "MMCX",
        },
      },
    },
  };
}

function digitalVtxSystemSource(): GenericPublicationSource<
  "digital-vtx-system",
  DigitalVtxSystemSpecifications
> {
  return {
    providerProduct: {
      id: "provider-digital-vtx-system",
      reviewStatus: "approved",
      reviewedCategory: "digital-vtx-system",
      title: "DJI O4 Air Unit Pro",
      imageUrl: "https://example.test/digital-vtx-system.jpg",
      classification: {
        category: "digital-vtx-system",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "digital-vtx-system",
      specifications: {},
    },
  };
}

function radioReceiverSource(): GenericPublicationSource<
  "radio-receiver",
  RadioReceiverSpecifications
> {
  return {
    providerProduct: {
      id: "provider-radio-receiver",
      reviewStatus: "approved",
      reviewedCategory: "radio-receiver",
      title: "TBS Nano RX Crossfire",
      imageUrl: "https://example.test/radio-receiver.jpg",
      classification: {
        category: "radio-receiver",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "radio-receiver",
      specifications: {
        radioProtocolText: {
          value: "Crossfire",
          confidence: "high",
          evidence: "Crossfire",
        },
      },
    },
  };
}

function escSource(): EscPublicationSource {
  return {
    providerProduct: {
      id: "provider-esc",
      reviewStatus: "approved",
      reviewedCategory: "esc",
      title: "Hobbywing XRotor 60A 4-in-1 ESC",
      imageUrl: "https://example.test/esc.jpg",
      classification: { category: "esc", confidence: "high" },
    },
    extraction: {
      extractorVersion: "spec-rules-v2",
      category: "esc",
      specifications: {
        architecture: { value: "4in1", confidence: "high", evidence: "4-in-1" },
        continuousCurrentA: { value: 60, confidence: "high", evidence: "60A" },
        burstCurrentA: { value: 80, confidence: "high", evidence: "80A burst" },
        inputCellMin: { value: 3, confidence: "high", evidence: "3-6S" },
        inputCellMax: { value: 6, confidence: "high", evidence: "3-6S" },
      },
    },
  };
}

function flightControllerSource(): FlightControllerPublicationSource {
  return {
    providerProduct: {
      id: "provider-fc",
      reviewStatus: "approved",
      reviewedCategory: "flight-controller",
      title: "SpeedyBee F405 Flight Controller",
      imageUrl: null,
      classification: { category: "flight-controller", confidence: "high" },
    },
    extraction: {
      extractorVersion: "spec-rules-v2",
      category: "flight-controller",
      specifications: {
        mcu: { value: "F405", confidence: "high", evidence: "F405" },
        gyro: { value: "BMI270", confidence: "high", evidence: "BMI270" },
        mountingPatternMm: {
          value: { widthMm: 30.5, heightMm: 30.5 },
          confidence: "high",
          evidence: "30.5x30.5",
        },
        inputCellMin: { value: 3, confidence: "high", evidence: "3-6S" },
        inputCellMax: { value: 6, confidence: "high", evidence: "3-6S" },
      },
    },
  };
}

function motorSource(): MotorPublicationSource {
  return {
    providerProduct: {
      id: "provider-motor",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "T-Motor F60 2207",
      imageUrl: "https://example.test/motor.jpg",
      classification: {
        category: "motor",
        confidence: "high",
      },
    },
    structuredSource: {
      revision: 4,
      currentExtractionId: "motor-extraction-4",
      sourceSnapshotId: "motor-snapshot-1",
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "motor",
      specifications: {
        kv: {
          value: 1950,
          confidence: "high",
          evidence: "1950 KV",
        },
      },
    },
  };
}

function propellerSource(): PropellerPublicationReadinessDraftSource {
  return {
    providerProduct: {
      id: "provider-propeller",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "HQProp 5x4.3x3",
      imageUrl: "https://example.test/propeller.jpg",
    },
    extraction: {
      extractorVersion: "extractor-v2",
      category: "propeller",
      specifications: {
        diameterIn: {
          value: 5,
          confidence: "high",
          evidence: "5 inch",
        },
      },
    },
  };
}

function frameRequest(
  intent: "preview" | "publish" = "preview",
): ProviderProductComponentPublicationEvaluationRequestFor<"frame"> {
  const acknowledgedQualityWarnings:
    readonly FramePublicationQualityAcknowledgement[] = [
      {
        code: "missing-frame-title-signal",
        fingerprint: "frame-fingerprint",
      },
    ];

  return {
    category: "frame",
    parsedForm: {
      category: "frame",
      intent,
      confirmed: intent === "publish",
      executionArguments: {
        input: {
          providerProductId: "provider-frame",
          overrides: {
            brand: "ByFPV",
            specifications: { wheelbase_mm: 225 },
          },
          acknowledgedQualityWarnings,
        },
      },
    },
  };
}

function batteryRequest(
  intent: "preview" | "publish" = "preview",
): ProviderProductComponentPublicationEvaluationRequestFor<"battery"> {
  const acknowledgedQualityWarnings:
    readonly BatteryPublicationQualityAcknowledgement[] = [
      {
        code: "classification-unknown",
        fingerprint: `battery-quality-v1:${"a".repeat(64)}`,
      },
    ];

  return {
    category: "battery",
    parsedForm: {
      category: "battery",
      intent,
      confirmed: intent === "publish",
      executionArguments: {
        input: {
          providerProductId: "provider-battery",
          overrides: {
            brand: "Tattu",
            specifications: {
              chemistry: "LiPo",
              cell_count: 4,
            },
          },
          acknowledgedQualityWarnings,
        },
      },
    },
  };
}

function escRequest(
  acknowledgedQualityWarnings: readonly EscPublicationQualityAcknowledgement[] = [],
  intent: "preview" | "publish" = "preview",
): ProviderProductComponentPublicationEvaluationRequestFor<"esc"> {
  return {
    category: "esc",
    parsedForm: {
      category: "esc",
      intent,
      confirmed: intent === "publish",
      executionArguments: {
        input: {
          providerProductId: "provider-esc",
          overrides: { brand: "Hobbywing", specifications: { firmware: "AM32" } },
          acknowledgedQualityWarnings,
        },
      },
    },
  };
}

function flightControllerRequest(
  acknowledgedQualityWarnings:
    readonly FlightControllerPublicationQualityAcknowledgement[] = [],
): ProviderProductComponentPublicationEvaluationRequestFor<"flight-controller"> {
  return {
    category: "flight-controller",
    parsedForm: {
      category: "flight-controller",
      intent: "preview",
      confirmed: false,
      executionArguments: {
        input: {
          providerProductId: "provider-fc",
          overrides: { brand: "SpeedyBee", specifications: { mcu: "F405" } },
          acknowledgedQualityWarnings,
        },
      },
    },
  };
}

function motorRequest(
  intent: "preview" | "publish" = "preview",
): ProviderProductComponentPublicationEvaluationRequestFor<"motor"> {
  const acknowledgedQualityWarnings:
    readonly MotorPublicationQualityAcknowledgement[] = [
      {
        code: "missing-motor-title-signal",
        fingerprint: "motor-fingerprint",
      },
    ];

  return {
    category: "motor",
    parsedForm: {
      category: "motor",
      intent,
      confirmed: intent === "publish",
      executionArguments: {
        input: {
          providerProductId: "provider-motor",
          overrides: {
            brand: "T-Motor",
            specifications: { kv: 1950 },
          },
          acknowledgedQualityWarnings,
          note: "Publication moteur",
          humanConfirmations: {
            identity: true,
            specifications: true,
            technicalReference: {
              structuredSourceRevision: 4,
              variantResolutionKey: "variant-resolution:unavailable",
            },
          },
        },
      },
    },
  };
}

function propellerRequest(
  intent: "preview" | "publish" = "preview",
): ProviderProductComponentPublicationEvaluationRequestFor<"propeller"> {
  return {
    category: "propeller",
    parsedForm: {
      category: "propeller",
      intent,
      confirmed: intent === "publish",
      executionArguments: {
        input: {
          providerProductId: "provider-propeller",
          overrides: {
            brand: "HQProp",
            specifications: { diameter_inches: 5 },
          },
          acknowledgedQualityWarningCodes: [
            "missing-propeller-title-signal",
          ],
        },
      },
    },
  };
}

function createHarness() {
  const sources = {
    battery: batterySource(),
    fpvCamera: fpvCameraSource(),
    videoTransmitter: videoTransmitterSource(),
    videoAntenna: videoAntennaSource(),
    digitalVtxSystem: digitalVtxSystemSource(),
    radioReceiver: radioReceiverSource(),
    esc: escSource(),
    flightController: flightControllerSource(),
    frame: frameSource(),
    motor: motorSource(),
    propeller: propellerSource(),
  };
  const drafts = {
    battery: batteryDraft(),
    fpvCamera: fpvCameraDraft(),
    esc: escDraft(),
    flightController: flightControllerDraft(),
    frame: frameDraft(),
    motor: motorDraft(),
    propeller: propellerDraft(),
  };
  const qualities = {
    battery: batteryQuality(),
    fpvCamera: fpvCameraQuality(),
    esc: escQuality(),
    flightController: flightControllerQuality(),
    frame: frameQuality(),
    motor: motorQuality(),
    propeller: propellerQuality(),
  };
  const calls = {
    batteryLoad: vi.fn(),
    batteryNarrow: vi.fn(),
    batteryAdapt: vi.fn(),
    batteryPrepare: vi.fn(),
    batteryQuality: vi.fn(),
    fpvCameraLoad: vi.fn(),
    fpvCameraNarrow: vi.fn(),
    fpvCameraAdapt: vi.fn(),
    fpvCameraPrepare: vi.fn(),
    fpvCameraQuality: vi.fn(),
    videoTransmitterLoad: vi.fn(),
    videoAntennaLoad: vi.fn(),
    digitalVtxSystemLoad: vi.fn(),
    radioReceiverLoad: vi.fn(),
    gpsModuleLoad: vi.fn(),
    buzzerLoad: vi.fn(),
    escLoad: vi.fn(),
    escNarrow: vi.fn(),
    escAdapt: vi.fn(),
    escPrepare: vi.fn(),
    escQuality: vi.fn(),
    flightControllerLoad: vi.fn(),
    flightControllerNarrow: vi.fn(),
    flightControllerAdapt: vi.fn(),
    flightControllerPrepare: vi.fn(),
    flightControllerQuality: vi.fn(),
    frameLoad: vi.fn(),
    frameNarrow: vi.fn(),
    frameAdapt: vi.fn(),
    framePrepare: vi.fn(),
    frameQuality: vi.fn(),
    motorLoad: vi.fn(),
    motorNarrow: vi.fn(),
    motorAdapt: vi.fn(),
    motorPrepare: vi.fn(),
    motorQuality: vi.fn(),
    propellerLoad: vi.fn(),
    propellerQuality: vi.fn(),
  };
  const frameProviderProduct = {
    providerProductId: "provider-frame",
    reviewStatus: "approved",
    reviewedCategory: "frame",
    title: "ByFPV F225 frame",
    imageUrl: "https://example.test/frame.jpg",
    classification: sources.frame.providerProduct.classification,
  } as const;
  const batteryProviderProduct = {
    providerProductId: "provider-battery",
    reviewStatus: "approved",
    reviewedCategory: "battery",
    title: "Tattu R-Line 4S 1300mAh LiPo battery",
    imageUrl: "https://example.test/battery.jpg",
    classification: sources.battery.providerProduct.classification,
  } as const;
  const fpvCameraProviderProduct = {
    providerProductId: "provider-fpv-camera",
    reviewStatus: "approved",
    reviewedCategory: "fpv-camera",
    title: "Foxeer Razer Mini V3 1200TVL FPV camera",
    imageUrl: "https://example.test/fpv-camera.jpg",
    classification: sources.fpvCamera.providerProduct.classification,
  } as const;
  const escProviderProduct = {
    providerProductId: "provider-esc",
    reviewStatus: "approved",
    reviewedCategory: "esc",
    title: "Hobbywing XRotor 60A 4-in-1 ESC",
    imageUrl: "https://example.test/esc.jpg",
    classification: sources.esc.providerProduct.classification,
  } as const;
  const flightControllerProviderProduct = {
    providerProductId: "provider-fc",
    reviewStatus: "approved",
    reviewedCategory: "flight-controller",
    title: "SpeedyBee F405 Flight Controller",
    imageUrl: null,
    classification: sources.flightController.providerProduct.classification,
  } as const;
  const motorProviderProduct = {
    providerProductId: "provider-motor",
    reviewStatus: "approved",
    reviewedCategory: "motor",
    title: "T-Motor F60 2207",
    imageUrl: "https://example.test/motor.jpg",
    classification: sources.motor.providerProduct.classification,
  } as const;

  const dependencies = {
    battery: {
      async loadSource(input) {
        calls.batteryLoad(input);
        return sources.battery;
      },
      narrowExtraction(extraction) {
        calls.batteryNarrow(extraction);
        const narrowed = sources.battery.extraction;

        if (!narrowed) {
          return null;
        }

        if (narrowed.category !== "battery") {
          throw new Error("invalid battery test fixture");
        }

        return narrowed;
      },
      toDraftProviderProduct(input) {
        calls.batteryAdapt(input);
        return batteryProviderProduct;
      },
      prepareDraft(input) {
        calls.batteryPrepare(input);
        return drafts.battery;
      },
      evaluateQuality(input) {
        calls.batteryQuality(input);
        return qualities.battery;
      },
    },
    "fpv-camera": {
      async loadSource(input) {
        calls.fpvCameraLoad(input);
        return sources.fpvCamera;
      },
      narrowExtraction(extraction) {
        calls.fpvCameraNarrow(extraction);
        const narrowed = sources.fpvCamera.extraction;

        if (!narrowed) {
          return null;
        }

        if (narrowed.category !== "fpv-camera") {
          throw new Error("invalid fpv camera test fixture");
        }

        return narrowed;
      },
      toDraftProviderProduct(input) {
        calls.fpvCameraAdapt(input);
        return fpvCameraProviderProduct;
      },
      prepareDraft(input) {
        calls.fpvCameraPrepare(input);
        return drafts.fpvCamera;
      },
      evaluateQuality(input) {
        calls.fpvCameraQuality(input);
        return qualities.fpvCamera;
      },
    },
    "video-transmitter": {
      async loadSource(input) {
        calls.videoTransmitterLoad(input);
        return sources.videoTransmitter;
      },
    },
    "video-antenna": {
      async loadSource(input) {
        calls.videoAntennaLoad(input);
        return sources.videoAntenna;
      },
    },
    "digital-vtx-system": {
      async loadSource(input) {
        calls.digitalVtxSystemLoad(input);
        return sources.digitalVtxSystem;
      },
    },
    "radio-receiver": {
      async loadSource(input) {
        calls.radioReceiverLoad(input);
        return sources.radioReceiver;
      },
    },
    "gps-module": {
      async loadSource(input) {
        calls.gpsModuleLoad(input);
        throw new Error("gps-module loadSource not used in this test.");
      },
    },
    buzzer: {
      async loadSource(input) {
        calls.buzzerLoad(input);
        throw new Error("buzzer loadSource not used in this test.");
      },
    },
    esc: {
      async loadSource(input) {
        calls.escLoad(input);
        return sources.esc;
      },
      narrowExtraction(extraction) {
        calls.escNarrow(extraction);
        const narrowed = sources.esc.extraction;
        if (!narrowed) return null;
        if (narrowed.category !== "esc") throw new Error("invalid esc test fixture");
        return narrowed;
      },
      toDraftProviderProduct(input) {
        calls.escAdapt(input);
        return escProviderProduct;
      },
      prepareDraft(input) {
        calls.escPrepare(input);
        return drafts.esc;
      },
      evaluateQuality(input) {
        calls.escQuality(input);
        return qualities.esc;
      },
    },
    "flight-controller": {
      async loadSource(input) {
        calls.flightControllerLoad(input);
        return sources.flightController;
      },
      narrowExtraction(extraction) {
        calls.flightControllerNarrow(extraction);
        const narrowed = sources.flightController.extraction;
        if (!narrowed) return null;
        if (narrowed.category !== "flight-controller") {
          throw new Error("invalid flight controller test fixture");
        }
        return narrowed;
      },
      toDraftProviderProduct(input) {
        calls.flightControllerAdapt(input);
        return flightControllerProviderProduct;
      },
      prepareDraft(input) {
        calls.flightControllerPrepare(input);
        return drafts.flightController;
      },
      evaluateQuality(input) {
        calls.flightControllerQuality(input);
        return qualities.flightController;
      },
    },
    frame: {
      async loadSource(input) {
        calls.frameLoad(input);
        return sources.frame;
      },
      narrowExtraction(extraction) {
        calls.frameNarrow(extraction);
        const narrowed = sources.frame.extraction;

        if (narrowed?.category !== "frame") {
          throw new Error("invalid frame test fixture");
        }

        return narrowed;
      },
      toDraftProviderProduct(input) {
        calls.frameAdapt(input);
        return frameProviderProduct;
      },
      prepareDraft(input) {
        calls.framePrepare(input);
        return drafts.frame;
      },
      evaluateQuality(input) {
        calls.frameQuality(input);
        return qualities.frame;
      },
    },
    motor: {
      async loadSource(input) {
        calls.motorLoad(input);
        return sources.motor;
      },
      narrowExtraction(extraction) {
        calls.motorNarrow(extraction);
        const narrowed = sources.motor.extraction;

        if (narrowed?.category !== "motor") {
          throw new Error("invalid motor test fixture");
        }

        return narrowed;
      },
      toDraftProviderProduct(input) {
        calls.motorAdapt(input);
        return motorProviderProduct;
      },
      prepareDraft(input) {
        calls.motorPrepare(input);
        return drafts.motor;
      },
      evaluateQuality(input) {
        calls.motorQuality(input);
        return qualities.motor;
      },
    },
    propeller: {
      async loadDraftWithSource(input) {
        calls.propellerLoad(input);
        return {
          source: sources.propeller,
          draft: drafts.propeller,
        };
      },
      evaluateQuality(input) {
        calls.propellerQuality(input);
        return qualities.propeller;
      },
    },
  } satisfies ProviderProductComponentPublicationEvaluatorDependencies;

  return {
    calls,
    dependencies,
    drafts,
    evaluators: createEvaluatorsDirect(dependencies),
    qualities,
    sources,
  };
}

describe("provider product component publication evaluator contracts", () => {
  it("exports the evaluator factory", () => {
    expect(createProviderProductComponentPublicationEvaluators).toBe(
      createEvaluatorsDirect,
    );
  });

  it("exports the PostgreSQL factory", () => {
    expect(
      createPostgresProviderProductComponentPublicationEvaluationService,
    ).toBe(createPostgresDirect);
  });

  it("creates the exhaustive evaluator map", () => {
    const { evaluators } = createHarness();

    expect(Object.keys(evaluators)).toEqual([
      "battery",
      "fpv-camera",
      "video-transmitter",
      "video-antenna",
      "digital-vtx-system",
      "radio-receiver",
      "gps-module",
      "buzzer",
      "esc",
      "flight-controller",
      "frame",
      "motor",
      "propeller",
    ]);
    expect(Object.isFrozen(evaluators)).toBe(true);
  });

  it("keeps the exact battery request and result", () => {
    expectTypeOf<
      Parameters<ProviderProductComponentPublicationEvaluator<"battery">>[0]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"battery">
    >();
    expectTypeOf<
      Awaited<
        ReturnType<
          ProviderProductComponentPublicationEvaluator<"battery">
        >
      >
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"battery">
    >();
  });

  it("keeps the exact esc request and result", () => {
    expectTypeOf<
      Parameters<ProviderProductComponentPublicationEvaluator<"esc">>[0]
    >().toEqualTypeOf<ProviderProductComponentPublicationEvaluationRequestFor<"esc">>();
    expectTypeOf<
      Awaited<ReturnType<ProviderProductComponentPublicationEvaluator<"esc">>>
    >().toEqualTypeOf<ProviderProductComponentPublicationEvaluationResultFor<"esc">>();
  });

  it("keeps the exact frame request and result", () => {
    expectTypeOf<
      Parameters<ProviderProductComponentPublicationEvaluator<"frame">>[0]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"frame">
    >();
    expectTypeOf<
      Awaited<
        ReturnType<
          ProviderProductComponentPublicationEvaluator<"frame">
        >
      >
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"frame">
    >();
  });

  it("keeps the exact motor request and result", () => {
    expectTypeOf<
      Parameters<ProviderProductComponentPublicationEvaluator<"motor">>[0]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"motor">
    >();
    expectTypeOf<
      Awaited<
        ReturnType<
          ProviderProductComponentPublicationEvaluator<"motor">
        >
      >
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"motor">
    >();
  });

  it("keeps the exact propeller request and result", () => {
    expectTypeOf<
      Parameters<
        ProviderProductComponentPublicationEvaluator<"propeller">
      >[0]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationRequestFor<"propeller">
    >();
    expectTypeOf<
      Awaited<
        ReturnType<
          ProviderProductComponentPublicationEvaluator<"propeller">
        >
      >
    >().toEqualTypeOf<
      ProviderProductComponentPublicationEvaluationResultFor<"propeller">
    >();
  });

  it("admits battery as an evaluator dependency", () => {
    expectTypeOf<
      IsAssignable<
        "battery",
        keyof ProviderProductComponentPublicationEvaluatorDependencies
      >
    >().toEqualTypeOf<true>();
  });

  it("keeps dependencies free of transaction repositories and execution data", () => {
    type FrameDependencies =
      ProviderProductComponentPublicationEvaluatorDependencies["frame"];
    type MotorDependencies =
      ProviderProductComponentPublicationEvaluatorDependencies["motor"];
    type PropellerDependencies =
      ProviderProductComponentPublicationEvaluatorDependencies["propeller"];
    type Forbidden =
      | "repository"
      | "lifecycle"
      | "clock"
      | "formData";

    expectTypeOf<
      Extract<Forbidden, keyof FrameDependencies>
    >().toEqualTypeOf<never>();
    expectTypeOf<
      Extract<Forbidden, keyof MotorDependencies>
    >().toEqualTypeOf<never>();
    expectTypeOf<
      Extract<Forbidden, keyof PropellerDependencies>
    >().toEqualTypeOf<never>();
  });
});

describe("battery publication evaluator", () => {
  it("runs the read-only source, draft, readiness, and quality chain once", async () => {
    const { calls, drafts, evaluators, qualities, sources } = createHarness();

    const result = await evaluators.battery(batteryRequest());

    expect(calls.batteryLoad).toHaveBeenCalledOnce();
    expect(calls.batteryLoad).toHaveBeenCalledWith({
      providerProductId: "provider-battery",
    });
    expect(calls.batteryNarrow).toHaveBeenCalledWith(
      sources.battery.extraction,
    );
    expect(calls.batteryAdapt).toHaveBeenCalledWith({
      providerProduct: sources.battery.providerProduct,
      providerProductId: "provider-battery",
    });
    expect(calls.batteryPrepare).toHaveBeenCalledOnce();
    expect(calls.batteryQuality).toHaveBeenCalledOnce();
    expect(result).toEqual({
      category: "battery",
      draft: drafts.battery,
      quality: qualities.battery,
    });
    expect(result.draft).toBe(drafts.battery);
    expect(result.quality).toBe(qualities.battery);
  });

  it("passes preview overrides and acknowledgements by identity", async () => {
    const request = batteryRequest();
    const input = request.parsedForm.executionArguments.input;
    const { calls, evaluators } = createHarness();

    await evaluators.battery(request);

    expect(calls.batteryPrepare.mock.calls[0]?.[0].overrides).toBe(
      input.overrides,
    );
    expect(
      calls.batteryQuality.mock.calls[0]?.[0].acknowledgedWarnings,
    ).toBe(input.acknowledgedQualityWarnings);
  });

  it("supports extraction absence without inventing specifications", async () => {
    const harness = createHarness();
    harness.sources.battery.extraction = null;

    await harness.evaluators.battery(batteryRequest());

    expect(harness.calls.batteryNarrow).toHaveBeenCalledWith(null);
    expect(
      harness.calls.batteryPrepare.mock.calls[0]?.[0].extraction,
    ).toBeNull();
  });

  it("propagates incompatible extraction, version, and unknown errors", async () => {
    for (const failure of [
      new BatteryPublicationError(
        "unsupported-category",
        "safe incompatible extraction",
      ),
      new BatteryPublicationError(
        "unsupported-version",
        "safe incompatible version",
      ),
      new Error("unknown evaluation failure"),
    ]) {
      const harness = createHarness();
      harness.dependencies.battery.narrowExtraction = vi.fn(() => {
        throw failure;
      });
      const evaluators = createEvaluatorsDirect(harness.dependencies);

      await expect(evaluators.battery(batteryRequest())).rejects.toBe(
        failure,
      );
      expect(harness.calls.batteryPrepare).not.toHaveBeenCalled();
      expect(harness.calls.batteryQuality).not.toHaveBeenCalled();
    }
  });
});

describe("esc publication evaluator", () => {
  it("runs the read-only esc source, draft, and quality chain", async () => {
    const harness = createHarness();
    const request = escRequest([
      { code: "missing-esc-title-signal", fingerprint: `esc-quality-v1:${"a".repeat(64)}` },
    ]);

    await expect(harness.evaluators.esc(request)).resolves.toEqual({
      category: "esc", draft: harness.drafts.esc, quality: harness.qualities.esc,
    });
    expect(harness.calls.escLoad).toHaveBeenCalledWith({ providerProductId: "provider-esc" });
    expect(harness.calls.escNarrow).toHaveBeenCalledWith(harness.sources.esc.extraction);
    expect(harness.calls.escPrepare.mock.calls[0]?.[0].overrides).toBe(
      request.parsedForm.executionArguments.input.overrides,
    );
    expect(harness.calls.escQuality.mock.calls[0]?.[0].acknowledgedWarnings).toBe(
      request.parsedForm.executionArguments.input.acknowledgedQualityWarnings,
    );
  });

  it("supports an absent extraction without inventing specifications", async () => {
    const harness = createHarness();
    harness.sources.esc.extraction = null;
    await harness.evaluators.esc(escRequest());
    expect(harness.calls.escPrepare.mock.calls[0]?.[0].extraction).toBeNull();
  });
});

describe("flight controller publication evaluator", () => {
  it("runs the read-only source, draft, and quality chain", async () => {
    const harness = createHarness();
    const acknowledgement = {
      code: "classification-unknown",
      fingerprint: `flight-controller-quality-v1:${"a".repeat(64)}`,
    } as const;
    const request = flightControllerRequest([acknowledgement]);

    await expect(
      harness.evaluators["flight-controller"](request),
    ).resolves.toEqual({
      category: "flight-controller",
      draft: harness.drafts.flightController,
      quality: harness.qualities.flightController,
    });
    expect(harness.calls.flightControllerLoad).toHaveBeenCalledWith({
      providerProductId: "provider-fc",
    });
    expect(harness.calls.flightControllerPrepare.mock.calls[0]?.[0].overrides)
      .toBe(request.parsedForm.executionArguments.input.overrides);
    expect(
      harness.calls.flightControllerQuality.mock.calls[0]?.[0]
        .acknowledgedWarnings,
    ).toBe(
      request.parsedForm.executionArguments.input.acknowledgedQualityWarnings,
    );
    expect(
      Object.keys(
        harness.sources.flightController.extraction?.category ===
          "flight-controller"
          ? harness.sources.flightController.extraction.specifications
          : {},
      ),
    ).toHaveLength(5);
    expect(
      Object.keys(harness.drafts.flightController.specifications),
    ).toHaveLength(14);
  });

  it("returns an incomplete draft when extraction is absent", async () => {
    const harness = createHarness();
    harness.sources.flightController.extraction = null;

    await harness.evaluators["flight-controller"](
      flightControllerRequest(),
    );
    expect(
      harness.calls.flightControllerPrepare.mock.calls[0]?.[0].extraction,
    ).toBeNull();
    expect(harness.drafts.flightController.readiness.status).toBe("incomplete");
  });
});

describe("frame publication evaluator", () => {
  it("calls the loader exactly once", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.frame(frameRequest());

    expect(calls.frameLoad).toHaveBeenCalledTimes(1);
  });

  it("passes the exact provider product id", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.frame(frameRequest());

    expect(calls.frameLoad).toHaveBeenCalledWith({
      providerProductId: "provider-frame",
    });
  });

  it("narrows the exact extraction", async () => {
    const { calls, evaluators, sources } = createHarness();

    await evaluators.frame(frameRequest());

    expect(calls.frameNarrow).toHaveBeenCalledWith(
      sources.frame.extraction,
    );
  });

  it("adapts the exact historical arguments", async () => {
    const { calls, evaluators, sources } = createHarness();

    await evaluators.frame(frameRequest());

    expect(calls.frameAdapt).toHaveBeenCalledWith({
      providerProduct: sources.frame.providerProduct,
      providerProductId: "provider-frame",
    });
  });

  it("passes overrides to draft preparation by identity", async () => {
    const request = frameRequest();
    const overrides =
      request.parsedForm.executionArguments.input.overrides;
    const { calls, evaluators } = createHarness();

    await evaluators.frame(request);

    expect(calls.framePrepare.mock.calls[0]?.[0].overrides).toBe(
      overrides,
    );
  });

  it("passes quality acknowledgements by identity", async () => {
    const request = frameRequest();
    const acknowledgements =
      request.parsedForm.executionArguments.input
        .acknowledgedQualityWarnings;
    const { calls, evaluators } = createHarness();

    await evaluators.frame(request);

    expect(
      calls.frameQuality.mock.calls[0]?.[0].acknowledgedWarnings,
    ).toBe(acknowledgements);
  });

  it("prepares the historical draft exactly once", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.frame(frameRequest());

    expect(calls.framePrepare).toHaveBeenCalledTimes(1);
  });

  it("evaluates quality once with the historical arguments", async () => {
    const { calls, drafts, evaluators, sources } = createHarness();

    await evaluators.frame(frameRequest());

    expect(calls.frameQuality).toHaveBeenCalledTimes(1);
    expect(calls.frameQuality).toHaveBeenCalledWith(
      expect.objectContaining({
        providerTitle: sources.frame.providerProduct.title,
        reviewedCategory: drafts.frame.reviewedCategory,
        classification: sources.frame.providerProduct.classification,
        draft: drafts.frame,
        extraction: sources.frame.extraction,
      }),
    );
  });

  it("returns the draft and quality by identity in a frame envelope", async () => {
    const { drafts, evaluators, qualities } = createHarness();

    const result = await evaluators.frame(frameRequest());

    expect(result).toEqual({
      category: "frame",
      draft: drafts.frame,
      quality: qualities.frame,
    });
    expect(result.draft).toBe(drafts.frame);
    expect(result.quality).toBe(qualities.frame);
  });
});

describe("motor publication evaluator", () => {
  it("calls the loader exactly once", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.motor(motorRequest());

    expect(calls.motorLoad).toHaveBeenCalledTimes(1);
  });

  it("passes the exact provider product id", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.motor(motorRequest());

    expect(calls.motorLoad).toHaveBeenCalledWith({
      providerProductId: "provider-motor",
    });
  });

  it("narrows the exact extraction", async () => {
    const { calls, evaluators, sources } = createHarness();

    await evaluators.motor(motorRequest());

    expect(calls.motorNarrow).toHaveBeenCalledWith(
      sources.motor.extraction,
    );
  });

  it("adapts the exact motor provider product source", async () => {
    const { calls, evaluators, sources } = createHarness();

    await evaluators.motor(motorRequest());

    expect(calls.motorAdapt).toHaveBeenCalledWith(
      sources.motor.providerProduct,
    );
  });

  it("keeps identity overrides and rebuilds technical values from the server source", async () => {
    const request = motorRequest();
    const { calls, evaluators } = createHarness();

    await evaluators.motor(request);

    expect(calls.motorPrepare.mock.calls[0]?.[0].overrides).toEqual({
      brand: "T-Motor",
      specifications: { kv: 1950 },
    });
    expect(calls.motorPrepare.mock.calls[0]?.[0].confirmations).toEqual({
      identity: true,
    });
  });

  it("keeps submitted identity proposed when only technical specifications are confirmed", async () => {
    const request = motorRequest();
    request.parsedForm.executionArguments.input.humanConfirmations = {
      ...request.parsedForm.executionArguments.input.humanConfirmations!,
      identity: false,
    };
    const { calls, evaluators } = createHarness();

    await evaluators.motor(request);

    expect(calls.motorPrepare.mock.calls[0]?.[0]).toMatchObject({
      overrides: {
        brand: "T-Motor",
        specifications: { kv: 1950 },
      },
      confirmations: { identity: false },
    });
  });

  it("does not promote submitted technical values when only identity is confirmed", async () => {
    const request = motorRequest();
    request.parsedForm.executionArguments.input.humanConfirmations = {
      ...request.parsedForm.executionArguments.input.humanConfirmations!,
      specifications: false,
    };
    const { calls, evaluators } = createHarness();

    await evaluators.motor(request);

    expect(calls.motorPrepare.mock.calls[0]?.[0]).toMatchObject({
      overrides: { brand: "T-Motor" },
      confirmations: { identity: true },
    });
    expect(calls.motorPrepare.mock.calls[0]?.[0].overrides).not.toHaveProperty(
      "specifications",
    );
  });

  it("keeps the note in parsedForm without injecting it elsewhere", async () => {
    const request = motorRequest();
    const { calls, evaluators } = createHarness();

    await evaluators.motor(request);

    expect(
      request.parsedForm.executionArguments.input.note,
    ).toBe("Publication moteur");
    expect(calls.motorPrepare.mock.calls[0]?.[0]).not.toHaveProperty(
      "note",
    );
    expect(calls.motorQuality.mock.calls[0]?.[0]).not.toHaveProperty(
      "note",
    );
  });

  it("passes quality acknowledgements by identity", async () => {
    const request = motorRequest();
    const acknowledgements =
      request.parsedForm.executionArguments.input
        .acknowledgedQualityWarnings;
    const { calls, evaluators } = createHarness();

    await evaluators.motor(request);

    expect(
      calls.motorQuality.mock.calls[0]?.[0].acknowledgedWarnings,
    ).toBe(acknowledgements);
  });

  it("prepares and evaluates exactly once", async () => {
    const { calls, drafts, evaluators, sources } = createHarness();

    await evaluators.motor(motorRequest());

    expect(calls.motorPrepare).toHaveBeenCalledTimes(1);
    expect(calls.motorQuality).toHaveBeenCalledTimes(1);
    expect(calls.motorQuality).toHaveBeenCalledWith(
      expect.objectContaining({
        providerTitle: sources.motor.providerProduct.title,
        classification: sources.motor.providerProduct.classification,
        draft: drafts.motor,
        extraction: sources.motor.extraction,
      }),
    );
  });

  it("returns the draft and quality by identity in a motor envelope", async () => {
    const { drafts, evaluators, qualities } = createHarness();

    const result = await evaluators.motor(motorRequest());

    expect(result).toEqual({
      category: "motor",
      draft: drafts.motor,
      quality: qualities.motor,
      technicalReference: {
        structuredSourceRevision: 4,
        variantResolutionKey: "variant-resolution:unavailable",
      },
    });
    expect(result.draft).toBe(drafts.motor);
    expect(result.quality).toBe(qualities.motor);
  });

  it("refreshes an obsolete variant key through an unconfirmed preview", async () => {
    const { calls, evaluators, sources } = createHarness();
    sources.motor.providerProduct.variantResolution = {
      status: "resolved",
      candidates: [
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolvedVariantId: null,
      resolvedCandidate: { kv: 1750, batteryCells: 6, motorSize: "2207" },
    };
    const currentVariantKey = createMotorPublicationVariantResolutionKey(
      sources.motor.providerProduct.variantResolution,
    );
    const staleRequest = motorRequest();
    staleRequest.parsedForm.executionArguments.input.humanConfirmations = {
      identity: true,
      specifications: true,
      technicalReference: {
        structuredSourceRevision: 4,
        variantResolutionKey: "variant-A",
      },
    };

    await expect(evaluators.motor(staleRequest)).rejects.toMatchObject({
      code: "draft-not-ready",
    });
    expect(calls.motorPrepare).not.toHaveBeenCalled();

    const refreshRequest = motorRequest();
    refreshRequest.parsedForm.executionArguments.input.humanConfirmations = {
      identity: true,
      specifications: false,
      technicalReference: {
        structuredSourceRevision: 4,
        variantResolutionKey: "variant-A",
      },
    };
    const refreshed = await evaluators.motor(refreshRequest);

    expect(refreshed.technicalReference).toEqual({
      structuredSourceRevision: 4,
      variantResolutionKey: currentVariantKey,
    });

    const confirmedRequest = motorRequest();
    confirmedRequest.parsedForm.executionArguments.input.humanConfirmations = {
      identity: true,
      specifications: true,
      technicalReference: refreshed.technicalReference,
    };
    await expect(evaluators.motor(confirmedRequest)).resolves.toMatchObject({
      technicalReference: refreshed.technicalReference,
    });
  });
});

describe("propeller publication evaluator", () => {
  it("calls the historical loader exactly once", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.propeller(propellerRequest());

    expect(calls.propellerLoad).toHaveBeenCalledTimes(1);
  });

  it("passes the exact provider product id", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.propeller(propellerRequest());

    expect(calls.propellerLoad).toHaveBeenCalledWith(
      expect.objectContaining({
        providerProductId: "provider-propeller",
      }),
    );
  });

  it("passes overrides to the historical loader by identity", async () => {
    const request = propellerRequest();
    const overrides =
      request.parsedForm.executionArguments.input.overrides;
    const { calls, evaluators } = createHarness();

    await evaluators.propeller(request);

    expect(calls.propellerLoad.mock.calls[0]?.[0].overrides).toBe(
      overrides,
    );
  });

  it("passes acknowledgement codes by identity", async () => {
    const request = propellerRequest();
    const codes =
      request.parsedForm.executionArguments.input
        .acknowledgedQualityWarningCodes;
    const { calls, evaluators } = createHarness();

    await evaluators.propeller(request);

    expect(
      calls.propellerQuality.mock.calls[0]?.[0]
        .acknowledgedWarningCodes,
    ).toBe(codes);
  });

  it("does not invent acknowledgement fingerprints", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.propeller(propellerRequest());

    expect(
      calls.propellerQuality.mock.calls[0]?.[0]
        .acknowledgedWarningCodes,
    ).toEqual(["missing-propeller-title-signal"]);
    expect(
      calls.propellerQuality.mock.calls[0]?.[0],
    ).not.toHaveProperty("acknowledgedWarnings");
  });

  it("passes the exact historical source and draft to quality", async () => {
    const { calls, drafts, evaluators, sources } = createHarness();

    await evaluators.propeller(propellerRequest());

    expect(calls.propellerQuality).toHaveBeenCalledWith(
      expect.objectContaining({
        providerTitle: sources.propeller.providerProduct.title,
        reviewedCategory:
          sources.propeller.providerProduct.reviewedCategory,
        draft: drafts.propeller,
        extraction: sources.propeller.extraction,
      }),
    );
  });

  it("preserves canPublish, draft, and quality by identity", async () => {
    const { drafts, evaluators, qualities } = createHarness();

    const result = await evaluators.propeller(propellerRequest());

    expect(result.draft).toBe(drafts.propeller);
    expect(result.quality).toBe(qualities.propeller);
    expect(result.quality.canPublish).toBe(true);
  });

  it("uses the same evaluation chain for preview and publish", async () => {
    const { calls, evaluators } = createHarness();

    await evaluators.propeller(propellerRequest("preview"));
    await evaluators.propeller(propellerRequest("publish"));

    expect(calls.propellerLoad).toHaveBeenCalledTimes(2);
    expect(calls.propellerQuality).toHaveBeenCalledTimes(2);
    expect(calls.propellerLoad.mock.calls[0]?.[0]).toEqual(
      calls.propellerLoad.mock.calls[1]?.[0],
    );
  });
});

describe("evaluator errors and immutability", () => {
  it("propagates a frame loader error by identity", async () => {
    const failure = new Error("frame loader failure");
    const harness = createHarness();
    harness.dependencies.frame.loadSource = vi.fn(async () => {
      throw failure;
    });
    const evaluators = createEvaluatorsDirect(harness.dependencies);

    await expect(evaluators.frame(frameRequest())).rejects.toBe(
      failure,
    );
  });

  it("propagates a frame narrowing error by identity", async () => {
    const failure = new Error("frame narrowing failure");
    const harness = createHarness();
    harness.dependencies.frame.narrowExtraction = vi.fn(() => {
      throw failure;
    });
    const evaluators = createEvaluatorsDirect(harness.dependencies);

    await expect(evaluators.frame(frameRequest())).rejects.toBe(
      failure,
    );
  });

  it("propagates a motor draft error by identity", async () => {
    const failure = new Error("motor draft failure");
    const harness = createHarness();
    harness.dependencies.motor.prepareDraft = vi.fn(() => {
      throw failure;
    });
    const evaluators = createEvaluatorsDirect(harness.dependencies);

    await expect(evaluators.motor(motorRequest())).rejects.toBe(
      failure,
    );
  });

  it("propagates a propeller quality error by identity", async () => {
    const failure = new Error("propeller quality failure");
    const harness = createHarness();
    harness.dependencies.propeller.evaluateQuality = vi.fn(() => {
      throw failure;
    });
    const evaluators = createEvaluatorsDirect(harness.dependencies);

    await expect(
      evaluators.propeller(propellerRequest()),
    ).rejects.toBe(failure);
  });

  it("accepts frozen requests and parsed forms without mutation", async () => {
    const request = frameRequest();
    Object.freeze(
      request.parsedForm.executionArguments.input
        .acknowledgedQualityWarnings,
    );
    Object.freeze(
      request.parsedForm.executionArguments.input.overrides,
    );
    Object.freeze(request.parsedForm.executionArguments.input);
    Object.freeze(request.parsedForm.executionArguments);
    Object.freeze(request.parsedForm);
    Object.freeze(request);
    const before = structuredClone(request);
    const { evaluators } = createHarness();

    await evaluators.frame(request);

    expect(request).toEqual(before);
  });

  it("does not call later steps after an evaluation error", async () => {
    const failure = new Error("adaptation failure");
    const harness = createHarness();
    harness.dependencies.frame.toDraftProviderProduct = vi.fn(() => {
      throw failure;
    });
    const evaluators = createEvaluatorsDirect(harness.dependencies);

    await expect(evaluators.frame(frameRequest())).rejects.toBe(
      failure,
    );
    expect(harness.calls.framePrepare).not.toHaveBeenCalled();
    expect(harness.calls.frameQuality).not.toHaveBeenCalled();
  });
});
