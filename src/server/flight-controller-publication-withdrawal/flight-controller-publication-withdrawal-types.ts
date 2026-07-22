import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS,
  type ComponentPublicationWithdrawalReasonCode,
  type ComponentPublicationWithdrawalRepository,
  type ComponentPublicationWithdrawalTransaction,
  type WithdrawPublishedComponentResult,
} from "../component-publication-withdrawal";

export const FLIGHT_CONTROLLER_PUBLICATION_WITHDRAWAL_REASONS =
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS;

export type FlightControllerPublicationWithdrawalReasonCode =
  ComponentPublicationWithdrawalReasonCode;

export type WithdrawPublishedFlightControllerInput = {
  providerProductId: string;
  reasonCode: FlightControllerPublicationWithdrawalReasonCode;
};

export type WithdrawPublishedFlightControllerResult = Omit<
  WithdrawPublishedComponentResult,
  "category" | "reasonCode"
> & {
  category: "flight-controller";
  reasonCode: FlightControllerPublicationWithdrawalReasonCode;
};

export type FlightControllerPublicationWithdrawalTransaction =
  ComponentPublicationWithdrawalTransaction;

export type FlightControllerPublicationWithdrawalRepository =
  ComponentPublicationWithdrawalRepository;

export type FlightControllerPublicationWithdrawalClock = {
  now(): Date;
};
