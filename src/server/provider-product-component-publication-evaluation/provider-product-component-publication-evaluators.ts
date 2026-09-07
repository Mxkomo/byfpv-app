import type {
  loadBatteryPublicationSource,
  narrowBatteryPublicationExtraction,
  toBatteryPublicationDraftProviderProduct,
} from "../battery-publication";
import type {
  evaluateBatteryPublicationQuality,
} from "../battery-publication-quality";
import type {
  loadFpvCameraPublicationSource,
  narrowFpvCameraPublicationExtraction,
  toFpvCameraPublicationDraftProviderProduct,
} from "../fpv-camera-publication";
import type {
  evaluateFpvCameraPublicationQuality,
} from "../fpv-camera-publication-quality";
import type {
  GenericPublicationSource,
} from "../generic-component-publication";
import { evaluateGenericPublicationQuality } from "../generic-component-publication/generic-component-publication-quality";
import { prepareGenericPublicationDraft } from "../generic-component-publication/generic-component-publication-draft";
import {
  narrowGenericPublicationExtraction,
  toGenericPublicationDraftProviderProduct,
} from "../generic-component-publication/generic-component-publication-source";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-transmitter-config";
import type { VideoTransmitterSpecifications } from "../../features/catalog/video-transmitter-specifications";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-antenna-config";
import type { VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } from "../generic-component-publication-configs/digital-vtx-system-config";
import type { DigitalVtxSystemSpecifications } from "../../features/catalog/digital-vtx-system-specifications";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/radio-receiver-config";
import type { RadioReceiverSpecifications } from "../../features/catalog/radio-receiver-specifications";
import { GPS_MODULE_PUBLICATION_CONFIG } from "../generic-component-publication-configs/gps-module-config";
import type { GpsModuleSpecifications } from "../../features/catalog/gps-module-specifications";
import { BUZZER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/buzzer-config";
import type { BuzzerSpecifications } from "../../features/catalog/buzzer-specifications";
import type {
  loadEscPublicationSource,
  narrowEscPublicationExtraction,
  toEscPublicationDraftProviderProduct,
} from "../esc-publication";
import type { evaluateEscPublicationQuality } from "../esc-publication-quality";
import type {
  loadFlightControllerPublicationSource,
  narrowFlightControllerPublicationExtraction,
  toFlightControllerPublicationDraftProviderProduct,
} from "../flight-controller-publication";
import type { evaluateFlightControllerPublicationQuality } from "../flight-controller-publication-quality";
import type {
  loadFramePublicationSource,
  narrowFramePublicationExtraction,
  toFramePublicationDraftProviderProduct,
} from "../frame-publication";
import type {
  evaluateFramePublicationQuality,
} from "../frame-publication-quality";
import type {
  evaluateMotorPublicationQuality,
} from "../motor-publication-quality/evaluate-motor-publication-quality";
import type {
  loadMotorPublicationSource,
  narrowMotorPublicationExtraction,
  toMotorPublicationDraftProviderProduct,
} from "../motor-publication";
import type {
  loadPropellerPublicationReadinessDraftWithSource,
  prepareBatteryPublicationDraft,
  prepareEscPublicationDraft,
  prepareFlightControllerPublicationDraft,
  prepareFramePublicationDraft,
  prepareFpvCameraPublicationDraft,
} from "../provider-publication-readiness";
import type {
  prepareMotorPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import type {
  evaluatePropellerPublicationQuality,
} from "../propeller-publication-quality";
import type {
  ProviderProductComponentPublicationEvaluationDependencies,
  ProviderProductComponentPublicationEvaluator,
} from "./provider-product-component-publication-evaluation-types";
import {
  createMotorPublicationVariantResolutionKey,
  resolveMotorPublicationConfirmedOverrides,
} from "../motor-publication/motor-publication-source";

type FrameLoadSource = (
  input: Pick<
    Parameters<typeof loadFramePublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadFramePublicationSource>;

type BatteryLoadSource = (
  input: Pick<
    Parameters<typeof loadBatteryPublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadBatteryPublicationSource>;

type EscLoadSource = (
  input: Pick<Parameters<typeof loadEscPublicationSource>[0], "providerProductId">,
) => ReturnType<typeof loadEscPublicationSource>;

type FpvCameraLoadSource = (
  input: Pick<
    Parameters<typeof loadFpvCameraPublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadFpvCameraPublicationSource>;

type FlightControllerLoadSource = (
  input: Pick<
    Parameters<typeof loadFlightControllerPublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadFlightControllerPublicationSource>;

type MotorLoadSource = (
  input: Pick<
    Parameters<typeof loadMotorPublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadMotorPublicationSource>;

type VideoTransmitterLoadSource = (
  input: Readonly<{ providerProductId: string }>,
) => Promise<
  GenericPublicationSource<"video-transmitter", VideoTransmitterSpecifications>
>;

type VideoAntennaLoadSource = (
  input: Readonly<{ providerProductId: string }>,
) => Promise<
  GenericPublicationSource<"video-antenna", VideoAntennaSpecifications>
>;

type RadioReceiverLoadSource = (
  input: Readonly<{ providerProductId: string }>,
) => Promise<
  GenericPublicationSource<"radio-receiver", RadioReceiverSpecifications>
>;

type GpsModuleLoadSource = (
  input: Readonly<{ providerProductId: string }>,
) => Promise<
  GenericPublicationSource<"gps-module", GpsModuleSpecifications>
>;

type BuzzerLoadSource = (
  input: Readonly<{ providerProductId: string }>,
) => Promise<
  GenericPublicationSource<"buzzer", BuzzerSpecifications>
>;

type DigitalVtxSystemLoadSource = (
  input: Readonly<{ providerProductId: string }>,
) => Promise<
  GenericPublicationSource<"digital-vtx-system", DigitalVtxSystemSpecifications>
>;

type PropellerLoadDraftWithSource = (
  input: Omit<
    Parameters<
      typeof loadPropellerPublicationReadinessDraftWithSource
    >[0],
    "repository"
  >,
) => ReturnType<
  typeof loadPropellerPublicationReadinessDraftWithSource
>;

export type ProviderProductComponentPublicationEvaluatorDependencies =
  Readonly<{
    battery: Readonly<{
      loadSource: BatteryLoadSource;
      narrowExtraction: typeof narrowBatteryPublicationExtraction;
      toDraftProviderProduct:
        typeof toBatteryPublicationDraftProviderProduct;
      prepareDraft: typeof prepareBatteryPublicationDraft;
      evaluateQuality: typeof evaluateBatteryPublicationQuality;
    }>;
    esc: Readonly<{
      loadSource: EscLoadSource;
      narrowExtraction: typeof narrowEscPublicationExtraction;
      toDraftProviderProduct: typeof toEscPublicationDraftProviderProduct;
      prepareDraft: typeof prepareEscPublicationDraft;
      evaluateQuality: typeof evaluateEscPublicationQuality;
    }>;
    "fpv-camera": Readonly<{
      loadSource: FpvCameraLoadSource;
      narrowExtraction: typeof narrowFpvCameraPublicationExtraction;
      toDraftProviderProduct:
        typeof toFpvCameraPublicationDraftProviderProduct;
      prepareDraft: typeof prepareFpvCameraPublicationDraft;
      evaluateQuality: typeof evaluateFpvCameraPublicationQuality;
    }>;
    "video-transmitter": Readonly<{
      loadSource: VideoTransmitterLoadSource;
    }>;
    "video-antenna": Readonly<{
      loadSource: VideoAntennaLoadSource;
    }>;
    "radio-receiver": Readonly<{
      loadSource: RadioReceiverLoadSource;
    }>;
    "gps-module": Readonly<{
      loadSource: GpsModuleLoadSource;
    }>;
    buzzer: Readonly<{
      loadSource: BuzzerLoadSource;
    }>;
    "digital-vtx-system": Readonly<{
      loadSource: DigitalVtxSystemLoadSource;
    }>;
    "flight-controller": Readonly<{
      loadSource: FlightControllerLoadSource;
      narrowExtraction: typeof narrowFlightControllerPublicationExtraction;
      toDraftProviderProduct:
        typeof toFlightControllerPublicationDraftProviderProduct;
      prepareDraft: typeof prepareFlightControllerPublicationDraft;
      evaluateQuality: typeof evaluateFlightControllerPublicationQuality;
    }>;
    frame: Readonly<{
      loadSource: FrameLoadSource;
      narrowExtraction: typeof narrowFramePublicationExtraction;
      toDraftProviderProduct:
        typeof toFramePublicationDraftProviderProduct;
      prepareDraft: typeof prepareFramePublicationDraft;
      evaluateQuality: typeof evaluateFramePublicationQuality;
    }>;
    motor: Readonly<{
      loadSource: MotorLoadSource;
      narrowExtraction: typeof narrowMotorPublicationExtraction;
      toDraftProviderProduct:
        typeof toMotorPublicationDraftProviderProduct;
      prepareDraft: typeof prepareMotorPublicationDraft;
      evaluateQuality: typeof evaluateMotorPublicationQuality;
    }>;
    propeller: Readonly<{
      loadDraftWithSource: PropellerLoadDraftWithSource;
      evaluateQuality: typeof evaluatePropellerPublicationQuality;
    }>;
  }>;

export function createProviderProductComponentPublicationEvaluators(
  dependencies: ProviderProductComponentPublicationEvaluatorDependencies,
): ProviderProductComponentPublicationEvaluationDependencies["evaluators"] {
  const battery: ProviderProductComponentPublicationEvaluator<"battery"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const source = await dependencies.battery.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction =
        dependencies.battery.narrowExtraction(source.extraction);
      const providerProduct =
        dependencies.battery.toDraftProviderProduct({
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        });
      const draft = dependencies.battery.prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependencies.battery.evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings:
          input.acknowledgedQualityWarnings,
      });

      return { category: "battery", draft, quality };
    };

  const fpvCamera: ProviderProductComponentPublicationEvaluator<"fpv-camera"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const source = await dependencies["fpv-camera"].loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction =
        dependencies["fpv-camera"].narrowExtraction(source.extraction);
      const providerProduct =
        dependencies["fpv-camera"].toDraftProviderProduct({
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        });
      const draft = dependencies["fpv-camera"].prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependencies["fpv-camera"].evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings:
          input.acknowledgedQualityWarnings,
      });

      return { category: "fpv-camera", draft, quality };
    };

  const videoTransmitter:
    ProviderProductComponentPublicationEvaluator<"video-transmitter"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const source = await dependencies["video-transmitter"].loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = narrowGenericPublicationExtraction(
        VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
        source.extraction,
      );
      const providerProduct = toGenericPublicationDraftProviderProduct(
        VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
        {
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        },
      );
      const draft = prepareGenericPublicationDraft(
        VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
        { providerProduct, extraction, overrides: input.overrides },
      );
      const quality = evaluateGenericPublicationQuality(
        VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
        {
          providerTitle: source.providerProduct.title,
          classification: source.providerProduct.classification,
          draft,
          extraction,
          acknowledgedWarnings: input.acknowledgedQualityWarnings,
        },
      );

      return { category: "video-transmitter", draft, quality };
    };

  const videoAntenna:
    ProviderProductComponentPublicationEvaluator<"video-antenna"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const source = await dependencies["video-antenna"].loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = narrowGenericPublicationExtraction(
        VIDEO_ANTENNA_PUBLICATION_CONFIG,
        source.extraction,
      );
      const providerProduct = toGenericPublicationDraftProviderProduct(
        VIDEO_ANTENNA_PUBLICATION_CONFIG,
        {
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        },
      );
      const draft = prepareGenericPublicationDraft(
        VIDEO_ANTENNA_PUBLICATION_CONFIG,
        { providerProduct, extraction, overrides: input.overrides },
      );
      const quality = evaluateGenericPublicationQuality(
        VIDEO_ANTENNA_PUBLICATION_CONFIG,
        {
          providerTitle: source.providerProduct.title,
          classification: source.providerProduct.classification,
          draft,
          extraction,
          acknowledgedWarnings: input.acknowledgedQualityWarnings,
        },
      );

      return { category: "video-antenna", draft, quality };
    };

  const digitalVtxSystem:
    ProviderProductComponentPublicationEvaluator<"digital-vtx-system"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const source = await dependencies["digital-vtx-system"].loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = narrowGenericPublicationExtraction(
        DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
        source.extraction,
      );
      const providerProduct = toGenericPublicationDraftProviderProduct(
        DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
        {
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        },
      );
      const draft = prepareGenericPublicationDraft(
        DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
        { providerProduct, extraction, overrides: input.overrides },
      );
      const quality = evaluateGenericPublicationQuality(
        DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
        {
          providerTitle: source.providerProduct.title,
          classification: source.providerProduct.classification,
          draft,
          extraction,
          acknowledgedWarnings: input.acknowledgedQualityWarnings,
        },
      );

      return { category: "digital-vtx-system", draft, quality };
    };

  const radioReceiver:
    ProviderProductComponentPublicationEvaluator<"radio-receiver"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const source = await dependencies["radio-receiver"].loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = narrowGenericPublicationExtraction(
        RADIO_RECEIVER_PUBLICATION_CONFIG,
        source.extraction,
      );
      const providerProduct = toGenericPublicationDraftProviderProduct(
        RADIO_RECEIVER_PUBLICATION_CONFIG,
        {
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        },
      );
      const draft = prepareGenericPublicationDraft(
        RADIO_RECEIVER_PUBLICATION_CONFIG,
        { providerProduct, extraction, overrides: input.overrides },
      );
      const quality = evaluateGenericPublicationQuality(
        RADIO_RECEIVER_PUBLICATION_CONFIG,
        {
          providerTitle: source.providerProduct.title,
          classification: source.providerProduct.classification,
          draft,
          extraction,
          acknowledgedWarnings: input.acknowledgedQualityWarnings,
        },
      );

      return { category: "radio-receiver", draft, quality };
    };

  const gpsModule: ProviderProductComponentPublicationEvaluator<"gps-module"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const source = await dependencies["gps-module"].loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = narrowGenericPublicationExtraction(
        GPS_MODULE_PUBLICATION_CONFIG,
        source.extraction,
      );
      const providerProduct = toGenericPublicationDraftProviderProduct(
        GPS_MODULE_PUBLICATION_CONFIG,
        {
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        },
      );
      const draft = prepareGenericPublicationDraft(
        GPS_MODULE_PUBLICATION_CONFIG,
        { providerProduct, extraction, overrides: input.overrides },
      );
      const quality = evaluateGenericPublicationQuality(
        GPS_MODULE_PUBLICATION_CONFIG,
        {
          providerTitle: source.providerProduct.title,
          classification: source.providerProduct.classification,
          draft,
          extraction,
          acknowledgedWarnings: input.acknowledgedQualityWarnings,
        },
      );

      return { category: "gps-module", draft, quality };
    };

  const buzzer: ProviderProductComponentPublicationEvaluator<"buzzer"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const source = await dependencies.buzzer.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = narrowGenericPublicationExtraction(
        BUZZER_PUBLICATION_CONFIG,
        source.extraction,
      );
      const providerProduct = toGenericPublicationDraftProviderProduct(
        BUZZER_PUBLICATION_CONFIG,
        {
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        },
      );
      const draft = prepareGenericPublicationDraft(BUZZER_PUBLICATION_CONFIG, {
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = evaluateGenericPublicationQuality(
        BUZZER_PUBLICATION_CONFIG,
        {
          providerTitle: source.providerProduct.title,
          classification: source.providerProduct.classification,
          draft,
          extraction,
          acknowledgedWarnings: input.acknowledgedQualityWarnings,
        },
      );

      return { category: "buzzer", draft, quality };
    };

  const esc: ProviderProductComponentPublicationEvaluator<"esc"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const source = await dependencies.esc.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = dependencies.esc.narrowExtraction(source.extraction);
      const providerProduct = dependencies.esc.toDraftProviderProduct({
        providerProduct: source.providerProduct,
        providerProductId: input.providerProductId,
      });
      const draft = dependencies.esc.prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependencies.esc.evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings: input.acknowledgedQualityWarnings,
      });
      return { category: "esc", draft, quality };
    };

  const flightController:
    ProviderProductComponentPublicationEvaluator<"flight-controller"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const dependency = dependencies["flight-controller"];
      const source = await dependency.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = dependency.narrowExtraction(source.extraction);
      const providerProduct = dependency.toDraftProviderProduct({
        providerProduct: source.providerProduct,
        providerProductId: input.providerProductId,
      });
      const draft = dependency.prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependency.evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings: input.acknowledgedQualityWarnings,
      });
      return { category: "flight-controller", draft, quality };
    };

  const frame: ProviderProductComponentPublicationEvaluator<"frame"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const source = await dependencies.frame.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction =
        dependencies.frame.narrowExtraction(source.extraction);
      const providerProduct =
        dependencies.frame.toDraftProviderProduct({
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        });
      const draft = dependencies.frame.prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependencies.frame.evaluateQuality({
        providerTitle: source.providerProduct.title,
        reviewedCategory: draft.reviewedCategory,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings:
          input.acknowledgedQualityWarnings,
      });

      return { category: "frame", draft, quality };
    };

  const motor: ProviderProductComponentPublicationEvaluator<"motor"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const source = await dependencies.motor.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction =
        dependencies.motor.narrowExtraction(source.extraction);
      const providerProduct =
        dependencies.motor.toDraftProviderProduct(
          source.providerProduct,
        );
      const overrides = resolveMotorPublicationConfirmedOverrides({
        source,
        extraction,
        overrides: input.overrides,
        confirmations: input.humanConfirmations,
      });
      const draft = dependencies.motor.prepareDraft({
        providerProduct,
        extraction,
        overrides,
        confirmations: { identity: input.humanConfirmations?.identity ?? false },
      });
      const quality = dependencies.motor.evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings:
          input.acknowledgedQualityWarnings,
      });

      if (!source.structuredSource) {
        throw new Error("Motor publication source requires a structured source reference.");
      }

      return {
        category: "motor",
        draft,
        quality,
        technicalReference: {
          structuredSourceRevision: source.structuredSource.revision,
          variantResolutionKey: createMotorPublicationVariantResolutionKey(
            source.providerProduct.variantResolution,
          ),
        },
      };
    };

  const propeller:
    ProviderProductComponentPublicationEvaluator<"propeller"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const { source, draft } =
        await dependencies.propeller.loadDraftWithSource({
          providerProductId: input.providerProductId,
          overrides: input.overrides,
        });
      const quality = dependencies.propeller.evaluateQuality({
        providerTitle: source.providerProduct.title,
        reviewedCategory:
          source.providerProduct.reviewedCategory,
        draft,
        extraction: source.extraction,
        acknowledgedWarningCodes:
          input.acknowledgedQualityWarningCodes,
      });

      return { category: "propeller", draft, quality };
    };

  return Object.freeze({
    battery,
    "fpv-camera": fpvCamera,
    "video-transmitter": videoTransmitter,
    "video-antenna": videoAntenna,
    "digital-vtx-system": digitalVtxSystem,
    "radio-receiver": radioReceiver,
    "gps-module": gpsModule,
    buzzer,
    esc,
    "flight-controller": flightController,
    frame,
    motor,
    propeller,
  });
}
