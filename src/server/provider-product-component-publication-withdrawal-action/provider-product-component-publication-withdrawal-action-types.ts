import type {
  ComponentPublicationWithdrawalErrorCode,
} from "../component-publication-withdrawal/component-publication-withdrawal-errors";
import type {
  AvailableComponentPublicationWithdrawalCategory,
  ComponentPublicationWithdrawalRegistryErrorCode,
} from "../component-publication-withdrawal-registry";
import type {
  FramePublicationWithdrawalErrorCode,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-errors";
import type {
  EscPublicationWithdrawalErrorCode,
} from "../esc-publication-withdrawal/esc-publication-withdrawal-errors";
import type { FlightControllerPublicationWithdrawalErrorCode } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-errors";
import type {
  MotorPublicationWithdrawalErrorCode,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-errors";
import type {
  ProviderProductComponentLifecycleService,
  ProviderProductComponentWithdrawalRequestFor,
  ProviderProductComponentWithdrawalResultFor,
} from "../provider-product-component-lifecycle";
import type {
  PropellerPublicationWithdrawalErrorCode,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-errors";

export type ProviderProductComponentPublicationWithdrawalIdleActionState =
  Readonly<{
    kind: "idle";
  }>;

export type ProviderProductComponentPublicationWithdrawnActionState = {
  [K in AvailableComponentPublicationWithdrawalCategory]: Readonly<{
    kind: "withdrawn";
    category: K;
    result: ProviderProductComponentWithdrawalResultFor<
      ProviderProductComponentWithdrawalRequestFor<K>
    >;
  }>;
}[AvailableComponentPublicationWithdrawalCategory];

export type ProviderProductComponentPublicationWithdrawalActionErrorCode =
  | ComponentPublicationWithdrawalErrorCode
  | ComponentPublicationWithdrawalRegistryErrorCode
  | EscPublicationWithdrawalErrorCode
  | FlightControllerPublicationWithdrawalErrorCode
  | FramePublicationWithdrawalErrorCode
  | MotorPublicationWithdrawalErrorCode
  | PropellerPublicationWithdrawalErrorCode
  | "confirmation-required"
  | "invalid-provider-product-id"
  | "invalid-withdrawal-reason"
  | "withdrawal-failed";

export type ProviderProductComponentPublicationWithdrawalErrorActionState =
  Readonly<{
    kind: "error";
    category?: AvailableComponentPublicationWithdrawalCategory;
    code: ProviderProductComponentPublicationWithdrawalActionErrorCode;
    message: string;
  }>;

export type ProviderProductComponentPublicationWithdrawalActionState =
  | ProviderProductComponentPublicationWithdrawalIdleActionState
  | ProviderProductComponentPublicationWithdrawnActionState
  | ProviderProductComponentPublicationWithdrawalErrorActionState;

export type ExecuteProviderProductComponentPublicationWithdrawalActionInput =
  Readonly<{
    category: AvailableComponentPublicationWithdrawalCategory;
    providerProductId: string;
    publicComponentHref: string | null;
    formData: FormData;
    lifecycleService: ProviderProductComponentLifecycleService;
  }>;

export type ExecuteProviderProductComponentPublicationWithdrawalActionResult =
  Readonly<{
    state: ProviderProductComponentPublicationWithdrawalActionState;
    revalidationPaths: readonly string[];
  }>;
