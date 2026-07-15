"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { assertProviderProductPublicationUiEnabled } from "@/server/provider-product-publication/provider-product-publication-ui-access";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import type { PropellerPublicationDraftActionState } from "./provider-publication-draft-ui";
import { submitPropellerPublicationDraft } from "./provider-publication-draft-action";

function revalidatePropellerPublicationPaths({
  providerProductId,
  publicComponentHref,
}: {
  providerProductId: string;
  publicComponentHref: string | null;
}) {
  revalidatePath("/components");
  revalidatePath("/builder/catalog");
  revalidatePath("/builder/select/propeller");
  revalidatePath(`/review/${providerProductId}`);
  revalidatePath(`/review/${providerProductId}/publication`);

  if (publicComponentHref) {
    revalidatePath(publicComponentHref);
  }
}

export async function previewPropellerPublicationDraftAction(
  providerProductId: string,
  previousState: PropellerPublicationDraftActionState,
  formData: FormData,
): Promise<PropellerPublicationDraftActionState> {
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
