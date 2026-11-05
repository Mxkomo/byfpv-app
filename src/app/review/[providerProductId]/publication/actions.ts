"use server";

import { requireCurrentReviewSchema } from "@/server/provider-product-review/local-schema-check";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import {
  assertProviderProductPublicationUiEnabled,
  assertProviderProductWithdrawalUiEnabled,
} from "@/server/provider-product-publication/provider-product-publication-ui-access";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import {
  PropellerPublicationWithdrawalError,
  isPropellerPublicationWithdrawalReasonCode,
  withdrawPublishedPropeller,
} from "@/server/propeller-publication-withdrawal";
import { createPostgresMotorPublicationRepository } from "../../../../server/motor-publication/postgres-motor-publication-repository";
import type {
  PropellerPublicationDraftActionState,
  PropellerPublicationWithdrawalActionState,
} from "./provider-publication-draft-ui";
import type { MotorPublicationDraftActionState } from "./motor-publication-draft-ui";
import { submitPropellerPublicationDraft } from "./provider-publication-draft-action";
import { submitMotorPublicationDraft } from "./motor-publication-draft-action";

function revalidatePropellerPublicationPaths({
  providerProductId,
  publicComponentHref,
}: {
  providerProductId: string;
  publicComponentHref: string | null;
}) {
  revalidatePath("/components");
  revalidatePath("/components/propeller");
  revalidatePath("/builder/select/propeller");
  revalidatePath(`/review/${providerProductId}`);
  revalidatePath(`/review/${providerProductId}/publication`);

  if (publicComponentHref) {
    revalidatePath(publicComponentHref);
  }
}

function revalidateMotorPublicationPaths({
  providerProductId,
  publicComponentHref,
}: {
  providerProductId: string;
  publicComponentHref: string | null;
}) {
  revalidatePath("/components");
  revalidatePath("/components/motor");
  revalidatePath("/builder/select/motor");
  revalidatePath(`/review/${providerProductId}`);
  revalidatePath(`/review/${providerProductId}/publication`);

  if (publicComponentHref) {
    revalidatePath(publicComponentHref);
  }
}

function withdrawalMessageFor(error: unknown) {
  if (error instanceof PropellerPublicationWithdrawalError) {
    switch (error.code) {
      case "invalid-withdrawal-reason":
        return "Choisissez un motif de retrait valide.";
      case "withdrawal-confirmation-required":
        return "Confirmez explicitement le retrait du catalogue.";
      case "publication-not-found":
      case "publication-not-published":
        return "Aucune publication publiée ne peut être retirée.";
      case "publication-component-link-missing":
      case "public-component-not-found":
      case "public-component-not-propeller":
      case "public-component-already-withdrawn-inconsistent":
      case "publication-withdrawal-state-inconsistent":
      case "repository-error":
      case "invalid-input":
      case "not-found":
        return "Retrait impossible pour le moment.";
    }
  }

  return "Retrait impossible pour le moment.";
}

export async function previewPropellerPublicationDraftAction(
  providerProductId: string,
  previousState: PropellerPublicationDraftActionState,
  formData: FormData,
): Promise<PropellerPublicationDraftActionState> {
  await requireCurrentReviewSchema();
  try {
    const runtime = getProviderProductReviewRuntime();
    const intent = formData.get("intent");

    if (intent === "publish") {
      try {
        assertProviderProductPublicationUiEnabled();
      } catch (error) {
        if (error instanceof ProviderProductReviewUiAccessError) {
          return {
            status: "error",
            draft: previousState.draft,
            message: "Publication fournisseur désactivée.",
            publication: null,
          };
        }

        throw error;
      }
    }

    const result = await submitPropellerPublicationDraft({
      readinessRepository: runtime.publicationReadinessRepository,
      publicationRepository: runtime.propellerPublicationRepository,
      providerProductId,
      previousState,
      formData,
      reviewFeatureEnabled: true,
      publicationFeatureEnabled: intent === "publish",
    });

    if (result.status === "published") {
      revalidatePropellerPublicationPaths({
        providerProductId,
        publicComponentHref: result.publication?.publicComponentHref ?? null,
      });
    }

    return result;
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      notFound();
    }

    throw error;
  }
}

export async function previewMotorPublicationDraftAction(
  providerProductId: string,
  previousState: MotorPublicationDraftActionState,
  formData: FormData,
): Promise<MotorPublicationDraftActionState> {
  await requireCurrentReviewSchema();
  try {
    try {
      assertProviderProductPublicationUiEnabled();
    } catch (error) {
      if (error instanceof ProviderProductReviewUiAccessError) {
        return {
          status: "error",
          draft: previousState.draft,
          message: "Publication fournisseur désactivée.",
          publication: null,
        };
      }

      throw error;
    }

    const runtime = getProviderProductReviewRuntime();
    const motorPublicationRepository = createPostgresMotorPublicationRepository({
      config: { databaseUrl: runtime.databaseUrl },
      sql: runtime.sql,
    });
    const result = await submitMotorPublicationDraft({
      repository: motorPublicationRepository,
      providerProductId,
      previousState,
      formData,
      publicationFeatureEnabled: true,
    });

    if (result.status === "published") {
      revalidateMotorPublicationPaths({
        providerProductId,
        publicComponentHref: result.publication?.publicComponentHref ?? null,
      });
    }

    return result;
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      notFound();
    }

    throw error;
  }
}

export async function withdrawPropellerPublicationAction(
  providerProductId: string,
  publicComponentHref: string | null,
  previousState: PropellerPublicationWithdrawalActionState,
  formData: FormData,
): Promise<PropellerPublicationWithdrawalActionState> {
  await requireCurrentReviewSchema();
  void previousState;

  try {
    assertProviderProductWithdrawalUiEnabled();

    if (formData.get("confirmWithdrawal") !== "on") {
      return {
        status: "error",
        message: "Confirmez explicitement le retrait du catalogue.",
      };
    }

    const reason = formData.get("reasonCode");

    if (typeof reason !== "string" || !isPropellerPublicationWithdrawalReasonCode(reason)) {
      return {
        status: "error",
        message: "Choisissez un motif de retrait valide.",
      };
    }

    const runtime = getProviderProductReviewRuntime();
    const result = await withdrawPublishedPropeller({
      repository: runtime.propellerPublicationWithdrawalRepository,
      input: {
        providerProductId,
        reasonCode: reason,
      },
    });

    if (result.changed) {
      revalidatePropellerPublicationPaths({
        providerProductId,
        publicComponentHref,
      });
    }

    return {
      status: "withdrawn",
      message: "Composant retiré du catalogue public.",
    };
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      return {
        status: "error",
        message: "Retrait du catalogue désactivé.",
      };
    }

    return {
      status: "error",
      message: withdrawalMessageFor(error),
    };
  }
}
