"use server";

import {
  FcEscStackPublicationWithdrawalError,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-errors";
import type {
  ProviderProductFcEscStackPublicationWithdrawalActionErrorCode,
  ProviderProductFcEscStackPublicationWithdrawalActionIssue,
  ProviderProductFcEscStackPublicationWithdrawalActionResult,
} from "./provider-product-fc-esc-stack-publication-withdrawal-action-types";
import {
  parseProviderProductFcEscStackPublicationWithdrawalActionInput,
  ProviderProductFcEscStackPublicationWithdrawalActionInputError,
} from "./provider-product-fc-esc-stack-publication-withdrawal-action-input";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";
import { revalidatePath } from "next/cache";

const UNKNOWN_WITHDRAWAL_MESSAGE =
  "Retrait de la stack FC/ESC impossible pour le moment.";

function freezeIssues(
  issues: readonly ProviderProductFcEscStackPublicationWithdrawalActionIssue[],
) {
  return Object.freeze(issues.map((issue) => Object.freeze({ ...issue })));
}

function errorResult({
  code,
  message,
  issues = [],
}: Readonly<{
  code: ProviderProductFcEscStackPublicationWithdrawalActionErrorCode;
  message: string;
  issues?: readonly ProviderProductFcEscStackPublicationWithdrawalActionIssue[];
}>): ProviderProductFcEscStackPublicationWithdrawalActionResult {
  return Object.freeze({
    ok: false,
    code,
    message,
    issues: freezeIssues(issues),
  });
}

function messageForErrorCode(
  code: FcEscStackPublicationWithdrawalError["code"],
) {
  switch (code) {
    case "invalid-input":
      return {
        code: "invalid-input" as const,
        message: "Le formulaire de retrait est invalide.",
      };
    case "provider-product-not-found":
      return {
        code: "provider-product-not-found" as const,
        message: "Le produit fournisseur est introuvable.",
      };
    case "publication-not-found":
      return {
        code: "publication-not-found" as const,
        message: "La publication fournisseur est introuvable.",
      };
    case "publication-target-conflict":
      return {
        code: "publication-target-conflict" as const,
        message: "La publication ne cible pas une stack FC/ESC.",
      };
    case "publication-not-published":
      return {
        code: "publication-not-published" as const,
        message: "Aucune publication active ne peut être retirée.",
      };
    case "public-bundle-not-found":
      return {
        code: "public-bundle-not-found" as const,
        message: "La stack publique est introuvable.",
      };
    case "unsupported-bundle-type":
      return {
        code: "unsupported-bundle-type" as const,
        message: "Le bundle public n'est pas une stack FC/ESC.",
      };
    case "invalid-publication-state":
      return {
        code: "invalid-publication-state" as const,
        message:
          "L'état de publication de la stack est incohérent. Aucune modification n'a été effectuée.",
      };
    case "invalid-bundle-state":
      return {
        code: "invalid-bundle-state" as const,
        message:
          "L'état de la stack publique est incohérent. Aucune modification n'a été effectuée.",
      };
    case "publication-foundation-failed":
    case "invalid-database-data":
    case "repository-error":
      return {
        code: "withdrawal-failed" as const,
        message: UNKNOWN_WITHDRAWAL_MESSAGE,
      };
  }
}

export async function withdrawProviderProductFcEscStackPublicationAction(
  formData: FormData,
): Promise<ProviderProductFcEscStackPublicationWithdrawalActionResult> {
  try {
    const input =
      parseProviderProductFcEscStackPublicationWithdrawalActionInput(formData);
    const runtime = getProviderProductReviewRuntime();
    const result = await runtime.fcEscStackLifecycle.executeWithdrawal({
      input,
    });

    if (result.changed) {
      revalidatePath(`/review/${result.providerProductId}`);
      revalidatePath(`/review/${result.providerProductId}/publication`);
    }

    return Object.freeze({
      ok: true,
      providerProductId: result.providerProductId,
      publicationId: result.publicationId,
      publicBundleId: result.publicBundleId,
      bundleType: result.bundleType,
      publicationStatus: result.publicationStatus,
      bundleCatalogStatus: result.bundleCatalogStatus,
      reasonCode: result.reasonCode,
      withdrawnAt: result.withdrawnAt.toISOString(),
      changed: result.changed,
    });
  } catch (error) {
    if (
      error instanceof
      ProviderProductFcEscStackPublicationWithdrawalActionInputError
    ) {
      return errorResult({
        code: error.code,
        message: error.message,
        issues: error.issues,
      });
    }

    if (error instanceof FcEscStackPublicationWithdrawalError) {
      const mapped = messageForErrorCode(error.code);
      return errorResult(mapped);
    }

    return errorResult({
      code: "withdrawal-failed",
      message: UNKNOWN_WITHDRAWAL_MESSAGE,
    });
  }
}
