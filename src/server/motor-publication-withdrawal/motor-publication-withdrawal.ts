import {
  withdrawPublishedComponent,
} from "../component-publication-withdrawal";
import {
  toMotorPublicationWithdrawalError,
} from "./motor-publication-withdrawal-errors";
import type {
  MotorPublicationWithdrawalRepository,
  WithdrawPublishedMotorInput,
  WithdrawPublishedMotorResult,
} from "./motor-publication-withdrawal-types";

type MotorPublicationWithdrawalClock = {
  now(): Date;
};

export async function withdrawPublishedMotor({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: MotorPublicationWithdrawalRepository;
  input: WithdrawPublishedMotorInput;
  clock?: MotorPublicationWithdrawalClock;
}): Promise<WithdrawPublishedMotorResult> {
  try {
    const result = await withdrawPublishedComponent({
      repository,
      input,
      expectedCategory: "motor",
      clock,
    });

    return {
      ...result,
      category: "motor",
      reasonCode: result.reasonCode,
    };
  } catch (error) {
    throw toMotorPublicationWithdrawalError(error);
  }
}
