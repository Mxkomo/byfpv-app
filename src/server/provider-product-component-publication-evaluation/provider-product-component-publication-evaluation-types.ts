import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import type {
  BatteryPublicationQualityAssessment,
} from "../battery-publication-quality";
import type {
  FpvCameraPublicationQualityAssessment,
} from "../fpv-camera-publication-quality";
import type {
  GenericProviderProductPublicationDraft,
  GenericPublicationQualityAssessment,
} from "../generic-component-publication";
import type { VideoTransmitterSpecifications } from "../../features/catalog/video-transmitter-specifications";
import type { VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import type { DigitalVtxSystemSpecifications } from "../../features/catalog/digital-vtx-system-specifications";
import type { RadioReceiverSpecifications } from "../../features/catalog/radio-receiver-specifications";
import type { GpsModuleSpecifications } from "../../features/catalog/gps-module-specifications";
import type { BuzzerSpecifications } from "../../features/catalog/buzzer-specifications";
import type {
  FramePublicationQualityAssessment,
} from "../frame-publication-quality";
import type { EscPublicationQualityAssessment } from "../esc-publication-quality";
import type { FlightControllerPublicationQualityAssessment } from "../flight-controller-publication-quality";
import type {
  MotorPublicationQualityAssessment,
} from "../motor-publication-quality/motor-publication-quality-types";
import type { MotorPublicationTechnicalReference } from "../motor-publication";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../provider-product-component-publication-form";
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
} from "../provider-publication-readiness";
import type {
  MotorProviderProductPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";

type ProviderProductComponentPublicationEvaluationContracts = {
  battery: {
    draft: BatteryProviderProductPublicationDraft;
    quality: BatteryPublicationQualityAssessment;
  };
  "fpv-camera": {
    draft: FpvCameraProviderProductPublicationDraft;
    quality: FpvCameraPublicationQualityAssessment;
  };
  "video-transmitter": {
    draft: GenericProviderProductPublicationDraft<
      "video-transmitter",
      VideoTransmitterSpecifications
    >;
    quality: GenericPublicationQualityAssessment;
  };
  "video-antenna": {
    draft: GenericProviderProductPublicationDraft<
      "video-antenna",
      VideoAntennaSpecifications
    >;
    quality: GenericPublicationQualityAssessment;
  };
  "digital-vtx-system": {
    draft: GenericProviderProductPublicationDraft<
      "digital-vtx-system",
      DigitalVtxSystemSpecifications
    >;
    quality: GenericPublicationQualityAssessment;
  };
  "radio-receiver": {
    draft: GenericProviderProductPublicationDraft<
      "radio-receiver",
      RadioReceiverSpecifications
    >;
    quality: GenericPublicationQualityAssessment;
  };
  "gps-module": {
    draft: GenericProviderProductPublicationDraft<
      "gps-module",
      GpsModuleSpecifications
    >;
    quality: GenericPublicationQualityAssessment;
  };
  buzzer: {
    draft: GenericProviderProductPublicationDraft<
      "buzzer",
      BuzzerSpecifications
    >;
    quality: GenericPublicationQualityAssessment;
  };
  esc: {
    draft: EscProviderProductPublicationDraft;
    quality: EscPublicationQualityAssessment;
  };
  "flight-controller": {
    draft: FlightControllerProviderProductPublicationDraft;
    quality: FlightControllerPublicationQualityAssessment;
  };
  frame: {
    draft: FrameProviderProductPublicationDraft;
    quality: FramePublicationQualityAssessment;
  };
  motor: {
    draft: MotorProviderProductPublicationDraft;
    quality: MotorPublicationQualityAssessment;
  };
  propeller: {
    draft: PropellerProviderProductPublicationDraft;
    quality: PropellerPublicationQualityAssessment;
  };
};

export type ProviderProductComponentPublicationEvaluationRequest = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    category: K;
    parsedForm: ParsedProviderProductComponentPublicationFormFor<K>;
  }>;
}[AvailableComponentPublicationCategory];

export type ProviderProductComponentPublicationEvaluationRequestFor<
  K extends AvailableComponentPublicationCategory,
> = Extract<
  ProviderProductComponentPublicationEvaluationRequest,
  { category: K }
>;

type ProviderProductComponentPublicationEvaluationResultForCategory<
  K extends AvailableComponentPublicationCategory,
> = Readonly<{
    category: K;
    draft: ProviderProductComponentPublicationEvaluationContracts[K]["draft"];
    quality: ProviderProductComponentPublicationEvaluationContracts[K]["quality"];
  }>;

type NonMotorPublicationEvaluationResult = {
  [K in Exclude<AvailableComponentPublicationCategory, "motor">]:
    ProviderProductComponentPublicationEvaluationResultForCategory<K>;
}[Exclude<AvailableComponentPublicationCategory, "motor">];

type MotorPublicationEvaluationResult = Readonly<{
  category: "motor";
  draft: ProviderProductComponentPublicationEvaluationContracts["motor"]["draft"];
  quality: ProviderProductComponentPublicationEvaluationContracts["motor"]["quality"];
  technicalReference: MotorPublicationTechnicalReference;
}>;

export type ProviderProductComponentPublicationEvaluationResult =
  | NonMotorPublicationEvaluationResult
  | MotorPublicationEvaluationResult;

export type ProviderProductComponentPublicationEvaluationResultFor<
  K extends AvailableComponentPublicationCategory,
> = Extract<
  ProviderProductComponentPublicationEvaluationResult,
  { category: K }
>;

export type ProviderProductComponentPublicationEvaluator<
  K extends AvailableComponentPublicationCategory,
> = (
  request: ProviderProductComponentPublicationEvaluationRequestFor<K>,
) => Promise<ProviderProductComponentPublicationEvaluationResultFor<K>>;

export type ProviderProductComponentPublicationEvaluationDependencies =
  Readonly<{
    evaluators: Readonly<{
      [K in AvailableComponentPublicationCategory]:
        ProviderProductComponentPublicationEvaluator<K>;
    }>;
  }>;

export type ProviderProductComponentPublicationEvaluationService =
  Readonly<{
    evaluate: <
      const TRequest extends
        ProviderProductComponentPublicationEvaluationRequest,
    >(
      request: TRequest,
    ) => Promise<
      ProviderProductComponentPublicationEvaluationResultFor<
        TRequest["category"]
      >
    >;
  }>;
