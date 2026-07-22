import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { withdrawPublishedBattery } from "../battery-publication-withdrawal/battery-publication-withdrawal";
import type {
  BatteryPublicationWithdrawalRepository,
  WithdrawPublishedBatteryInput,
  WithdrawPublishedBatteryResult,
} from "../battery-publication-withdrawal/battery-publication-withdrawal-types";
import type { withdrawPublishedEsc } from "../esc-publication-withdrawal/esc-publication-withdrawal";
import type {
  EscPublicationWithdrawalRepository,
  WithdrawPublishedEscInput,
  WithdrawPublishedEscResult,
} from "../esc-publication-withdrawal/esc-publication-withdrawal-types";
import type { withdrawPublishedFlightController } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal";
import type {
  FlightControllerPublicationWithdrawalRepository,
  WithdrawPublishedFlightControllerInput,
  WithdrawPublishedFlightControllerResult,
} from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-types";
import type { withdrawPublishedFrame } from "../frame-publication-withdrawal/frame-publication-withdrawal";
import type {
  FramePublicationWithdrawalRepository,
  WithdrawPublishedFrameInput,
  WithdrawPublishedFrameResult,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-types";
import type { withdrawPublishedMotor } from "../motor-publication-withdrawal/motor-publication-withdrawal";
import type {
  MotorPublicationWithdrawalRepository,
  WithdrawPublishedMotorInput,
  WithdrawPublishedMotorResult,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-types";
import type { withdrawPublishedPropeller } from "../propeller-publication-withdrawal/propeller-publication-withdrawal";
import type {
  PropellerPublicationWithdrawalRepository,
  WithdrawPublishedPropellerInput,
  WithdrawPublishedPropellerResult,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-types";

export type AvailableComponentPublicationWithdrawalContracts = {
  battery: {
    input: WithdrawPublishedBatteryInput;
    result: WithdrawPublishedBatteryResult;
    repository: BatteryPublicationWithdrawalRepository;
    withdraw: typeof withdrawPublishedBattery;
  };
  esc: {
    input: WithdrawPublishedEscInput;
    result: WithdrawPublishedEscResult;
    repository: EscPublicationWithdrawalRepository;
    withdraw: typeof withdrawPublishedEsc;
  };
  "flight-controller": {
    input: WithdrawPublishedFlightControllerInput;
    result: WithdrawPublishedFlightControllerResult;
    repository: FlightControllerPublicationWithdrawalRepository;
    withdraw: typeof withdrawPublishedFlightController;
  };
  frame: {
    input: WithdrawPublishedFrameInput;
    result: WithdrawPublishedFrameResult;
    repository: FramePublicationWithdrawalRepository;
    withdraw: typeof withdrawPublishedFrame;
  };
  motor: {
    input: WithdrawPublishedMotorInput;
    result: WithdrawPublishedMotorResult;
    repository: MotorPublicationWithdrawalRepository;
    withdraw: typeof withdrawPublishedMotor;
  };
  propeller: {
    input: WithdrawPublishedPropellerInput;
    result: WithdrawPublishedPropellerResult;
    repository: PropellerPublicationWithdrawalRepository;
    withdraw: typeof withdrawPublishedPropeller;
  };
};

export type AvailableComponentPublicationWithdrawalCategory =
  keyof AvailableComponentPublicationWithdrawalContracts;

export type UnavailableComponentPublicationWithdrawalCategory = Exclude<
  BuilderComponentRouteSlug,
  AvailableComponentPublicationWithdrawalCategory
>;

export type AvailableComponentPublicationWithdrawalDefinition<
  K extends AvailableComponentPublicationWithdrawalCategory,
> = Readonly<{
  status: "available";
  category: K;
  withdraw: AvailableComponentPublicationWithdrawalContracts[K]["withdraw"];
}>;

export type UnavailableComponentPublicationWithdrawalDefinition<
  K extends UnavailableComponentPublicationWithdrawalCategory,
> = Readonly<{
  status: "unavailable";
  category: K;
  reason: "withdrawal-not-implemented";
}>;

export type ComponentPublicationWithdrawalRegistry = {
  readonly [K in BuilderComponentRouteSlug]:
    K extends AvailableComponentPublicationWithdrawalCategory
      ? AvailableComponentPublicationWithdrawalDefinition<K>
      : K extends UnavailableComponentPublicationWithdrawalCategory
        ? UnavailableComponentPublicationWithdrawalDefinition<K>
        : never;
};

export type ComponentPublicationWithdrawalDefinition =
  ComponentPublicationWithdrawalRegistry[BuilderComponentRouteSlug];

export type AnyAvailableComponentPublicationWithdrawalDefinition = {
  [K in AvailableComponentPublicationWithdrawalCategory]:
    AvailableComponentPublicationWithdrawalDefinition<K>;
}[AvailableComponentPublicationWithdrawalCategory];
