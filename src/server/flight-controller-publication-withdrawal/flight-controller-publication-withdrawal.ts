import { withdrawPublishedComponent } from "../component-publication-withdrawal";
import { toFlightControllerPublicationWithdrawalError } from "./flight-controller-publication-withdrawal-errors";
import type {
  FlightControllerPublicationWithdrawalClock,
  FlightControllerPublicationWithdrawalRepository,
  WithdrawPublishedFlightControllerInput,
  WithdrawPublishedFlightControllerResult,
} from "./flight-controller-publication-withdrawal-types";

export async function withdrawPublishedFlightController({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: FlightControllerPublicationWithdrawalRepository;
  input: WithdrawPublishedFlightControllerInput;
  clock?: FlightControllerPublicationWithdrawalClock;
}): Promise<WithdrawPublishedFlightControllerResult> {
  try {
    const result = await withdrawPublishedComponent({
      repository,
      input: {
        providerProductId: input.providerProductId,
        reasonCode: input.reasonCode,
        note: null,
      },
      expectedCategory: "flight-controller",
      clock,
    });

    return {
      ...result,
      category: "flight-controller",
      reasonCode: result.reasonCode,
    };
  } catch (error) {
    throw toFlightControllerPublicationWithdrawalError(error);
  }
}
