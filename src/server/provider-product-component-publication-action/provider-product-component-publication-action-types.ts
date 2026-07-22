import type {
  AvailableComponentPublicationCategory,
  ComponentPublicationRegistryErrorCode,
} from "../component-publication-registry";
import type {
  BatteryPublicationErrorCode,
} from "../battery-publication";
import type {
  FramePublicationErrorCode,
} from "../frame-publication";
import type { EscPublicationErrorCode } from "../esc-publication";
import type { FlightControllerPublicationErrorCode } from "../flight-controller-publication";
import type {
  MotorPublicationErrorCode,
} from "../motor-publication";
import type {
  ParsedProviderProductComponentPublicationForm,
  ParsedProviderProductComponentPublicationFormFor,
  ProviderProductComponentPublicationFormErrorCode,
  ProviderProductComponentPublicationFormIssue,
} from "../provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluationService,
} from "../provider-product-component-publication-evaluation";
import type {
  ProviderProductComponentLifecycleService,
  ProviderProductComponentPublicationRequestFor,
  ProviderProductComponentPublicationResultFor,
} from "../provider-product-component-lifecycle";
import type {
  PropellerPublicationErrorCode,
} from "../propeller-publication";

export type ProviderProductComponentPublicationActionIssue =
  ProviderProductComponentPublicationFormIssue;

export type ProviderProductComponentPublicationActionErrorCode =
  | ProviderProductComponentPublicationFormErrorCode
  | ComponentPublicationRegistryErrorCode
  | BatteryPublicationErrorCode
  | EscPublicationErrorCode
  | FlightControllerPublicationErrorCode
  | FramePublicationErrorCode
  | MotorPublicationErrorCode
  | PropellerPublicationErrorCode
  | "confirmation-required"
  | "publication-failed";

export type ProviderProductComponentPublicationIdleActionState = Readonly<{
  kind: "idle";
}>;

export type ProviderProductComponentPublicationPreviewActionState = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    kind: "validated-preview";
    category: K;
    parsedForm: ParsedProviderProductComponentPublicationFormFor<K>;
    evaluation:
      ProviderProductComponentPublicationEvaluationResultFor<K>;
  }>;
}[AvailableComponentPublicationCategory];

export type ProviderProductComponentPublishedActionState = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    kind: "published";
    category: K;
    result: ProviderProductComponentPublicationResultFor<
      ProviderProductComponentPublicationRequestFor<K>
    >;
  }>;
}[AvailableComponentPublicationCategory];

export type ProviderProductComponentPublicationErrorActionState = Readonly<{
  kind: "error";
  category?: AvailableComponentPublicationCategory;
  code: ProviderProductComponentPublicationActionErrorCode;
  message: string;
  issues: readonly ProviderProductComponentPublicationActionIssue[];
}>;

export type ProviderProductComponentPublicationActionState =
  | ProviderProductComponentPublicationIdleActionState
  | ProviderProductComponentPublicationPreviewActionState
  | ProviderProductComponentPublishedActionState
  | ProviderProductComponentPublicationErrorActionState;

export type ExecuteProviderProductComponentPublicationActionInput =
  Readonly<{
    category: unknown;
    providerProductId: unknown;
    formData: FormData;
    lifecycleService: ProviderProductComponentLifecycleService;
    evaluationService:
      ProviderProductComponentPublicationEvaluationService;
  }>;

export type ExecuteProviderProductComponentPublicationActionResult =
  Readonly<{
    state: ProviderProductComponentPublicationActionState;
    revalidationPaths: readonly string[];
  }>;

export type ProviderProductComponentPublicationActionParsedForm =
  ParsedProviderProductComponentPublicationForm;
