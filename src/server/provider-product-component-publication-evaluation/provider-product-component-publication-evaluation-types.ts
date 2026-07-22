import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import type {
  BatteryPublicationQualityAssessment,
} from "../battery-publication-quality";
import type {
  FramePublicationQualityAssessment,
} from "../frame-publication-quality";
import type { EscPublicationQualityAssessment } from "../esc-publication-quality";
import type { FlightControllerPublicationQualityAssessment } from "../flight-controller-publication-quality";
import type {
  MotorPublicationQualityAssessment,
} from "../motor-publication-quality/motor-publication-quality-types";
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

export type ProviderProductComponentPublicationEvaluationResult = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    category: K;
    draft:
      ProviderProductComponentPublicationEvaluationContracts[K]["draft"];
    quality:
      ProviderProductComponentPublicationEvaluationContracts[K]["quality"];
  }>;
}[AvailableComponentPublicationCategory];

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
