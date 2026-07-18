"use server";

import {
  assertProviderProductWithdrawalUiEnabled,
} from "@/server/provider-product-publication/provider-product-publication-ui-access";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import {
  withdrawPublishedMotor,
} from "@/server/motor-publication-withdrawal";
import {
  createPostgresMotorPublicationWithdrawalRepository,
} from "@/server/motor-publication-withdrawal/postgres-motor-publication-withdrawal-repository";
import {
  parseMotorPublicationWithdrawalForm,
  type MotorPublicationWithdrawalActionState,
} from "./motor-publication-withdrawal-ui";
import {
  motorWithdrawalErrorState,
  motorWithdrawalMessageFor,
  resolveServerMotorPublicComponentHref,
  revalidateMotorWithdrawalPaths,
} from "./motor-publication-withdrawal-action-support";

export async function withdrawMotorPublicationAction(
  providerProductId: string,
  previousState: MotorPublicationWithdrawalActionState,
  formData: FormData,
): Promise<MotorPublicationWithdrawalActionState> {
  try {
    assertProviderProductWithdrawalUiEnabled();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      return errorState({
        previousState,
        message: "Retrait du catalogue désactivé.",
      });
    }

    throw error;
  }

  let parsed: ReturnType<typeof parseMotorPublicationWithdrawalForm>;

  try {
    parsed = parseMotorPublicationWithdrawalForm({
      providerProductId,
      formData,
    });
  } catch (error) {
    return errorState({
      previousState,
      message: motorWithdrawalMessageFor(error),
    });
  }

  try {
    const runtime = getProviderProductReviewRuntime();
    const repository = createPostgresMotorPublicationWithdrawalRepository({
      config: { databaseUrl: runtime.databaseUrl },
      sql: runtime.sql,
    });
    const result = await withdrawPublishedMotor({
      repository,
      input: parsed,
    });
    const publicComponentHref = await resolveServerMotorPublicComponentHref({
      runtime,
      providerProductId: parsed.providerProductId,
      publicComponentId: result.publicComponentId,
    });

    revalidateMotorWithdrawalPaths({
      providerProductId: parsed.providerProductId,
      publicComponentHref,
    });

    return {
      status: "withdrawn",
      message: result.changed
        ? "Moteur retiré du catalogue public."
        : "Le moteur était déjà retiré du catalogue public.",
      reasonCode: result.reasonCode,
      changed: result.changed,
      note: parsed.note,
    };
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      return errorState({
        previousState,
        message: "Retrait du catalogue désactivé.",
      });
    }

    return errorState({
      previousState,
      message: motorWithdrawalMessageFor(error),
    });
  }
}

function errorState({
  previousState,
  message,
}: {
  previousState: MotorPublicationWithdrawalActionState;
  message: string;
}): MotorPublicationWithdrawalActionState {
  return motorWithdrawalErrorState({ previousState, message });
}
