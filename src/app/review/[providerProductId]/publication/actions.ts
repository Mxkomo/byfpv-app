"use server";

import { notFound } from "next/navigation";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import type { PropellerPublicationDraftActionState } from "./provider-publication-draft-ui";
import { previewPropellerPublicationDraft } from "./provider-publication-draft-action";

export async function previewPropellerPublicationDraftAction(
  providerProductId: string,
  _previousState: PropellerPublicationDraftActionState,
  formData: FormData,
): Promise<PropellerPublicationDraftActionState> {
  try {
    const runtime = getProviderProductReviewRuntime();

    return previewPropellerPublicationDraft({
      repository: runtime.publicationReadinessRepository,
      providerProductId,
      formData,
      featureEnabled: true,
    });
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      notFound();
    }

    throw error;
  }
}
