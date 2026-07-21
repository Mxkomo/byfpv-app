import { withdrawPublishedComponent } from "../component-publication-withdrawal";
import { toBatteryPublicationWithdrawalError } from "./battery-publication-withdrawal-errors";
import type {
  BatteryPublicationWithdrawalClock,
  BatteryPublicationWithdrawalRepository,
  WithdrawPublishedBatteryInput,
  WithdrawPublishedBatteryResult,
} from "./battery-publication-withdrawal-types";

export async function withdrawPublishedBattery({
  repository,
  input,
  clock = { now: () => new Date() },
}: {
  repository: BatteryPublicationWithdrawalRepository;
  input: WithdrawPublishedBatteryInput;
  clock?: BatteryPublicationWithdrawalClock;
}): Promise<WithdrawPublishedBatteryResult> {
  try {
    const result = await withdrawPublishedComponent({
      repository,
      input: {
        providerProductId: input.providerProductId,
        reasonCode: input.reasonCode,
        note: null,
      },
      expectedCategory: "battery",
      clock,
    });

    return {
      ...result,
      category: "battery",
      reasonCode: result.reasonCode,
    };
  } catch (error) {
    throw toBatteryPublicationWithdrawalError(error);
  }
}
