"use server";

import { requireCurrentReviewSchema } from "@/server/provider-product-review/local-schema-check";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { reviewProviderProduct } from "@/server/provider-product-review/provider-product-review";
import { getProviderProductReviewProduct } from "@/server/provider-product-review/provider-product-review";
import {
  analyzeFrameReviewVariants,
  FRAME_REVIEW_STALE_SOURCE_MESSAGE,
  getFrameReviewApprovalBlockers,
} from "../../server/provider-product-review/provider-product-frame-review-preparation";
import { ProviderProductReviewError } from "@/server/provider-product-review/provider-product-review-errors";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { parseReviewActionFields } from "./provider-product-review-ui";
import {
  cancelProviderProductMotorVariantResolution,
  ProviderProductVariantReviewResolutionError,
  resolveProviderProductMotorVariant,
} from "@/server/provider-product-variants";

function formText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function changeProviderProductReviewStatusAction(formData: FormData) {
  await requireCurrentReviewSchema();
  let runtime;

  try {
    runtime = getProviderProductReviewRuntime();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      notFound();
    }

    throw error;
  }

  const fields = parseReviewActionFields({
    providerProductId: formData.get("providerProductId"),
    nextStatus: formData.get("nextStatus"),
    reviewedCategory: formData.get("reviewedCategory"),
    note: formData.get("note"),
  });

  if (!fields) {
    redirect("/review?review=error");
  }

  if (fields.nextStatus === "approved" && fields.reviewedCategory === null) {
    redirect(`/review/${fields.providerProductId}?review=category-required`);
  }

  if (fields.nextStatus === "approved" && fields.reviewedCategory === "frame") {
    const product = await getProviderProductReviewProduct({
      repository: runtime.repository,
      providerProductId: fields.providerProductId,
    });
    const structuredSource =
      await runtime.structuredSpecSourceRepository.getSource(
        fields.providerProductId,
        "frame",
      );
    const commercialResolution =
      await runtime.frameCommercialConfigurationResolutionRepository.getCurrentResolution(
        fields.providerProductId,
      );
    const blockers = getFrameReviewApprovalBlockers({
      providerProductId: fields.providerProductId,
      classificationCategory: product.classification.category,
      productSourceSnapshotId: product.sourceSnapshotId ?? null,
      structuredSource,
      canonicalExtraction: product.specExtraction,
      publicationExists: product.publication?.status === "published",
      variantAnalysis: analyzeFrameReviewVariants({
        title: product.title,
        classification: product.classification,
      }),
      commercialResolution,
    });

    if (blockers.length > 0) {
      if (blockers.includes(FRAME_REVIEW_STALE_SOURCE_MESSAGE)) {
        redirect(
          `/review/${fields.providerProductId}?review=frame-source-stale`,
        );
      }
      redirect(`/review/${fields.providerProductId}?review=error`);
    }
  }

  let feedback: "updated" | "unchanged";

  try {
    const result = await reviewProviderProduct({
      repository: runtime.repository,
      providerProductId: fields.providerProductId,
      nextStatus: fields.nextStatus,
      reviewedCategory: fields.reviewedCategory,
      note: fields.note,
    });
    feedback = result.changed ? "updated" : "unchanged";
  } catch (error) {
    if (
      error instanceof ProviderProductReviewError &&
      error.code === "not-found"
    ) {
      notFound();
    }

    redirect(`/review/${fields.providerProductId}?review=error`);
  }

  revalidatePath("/review");
  revalidatePath(`/review/${fields.providerProductId}`);
  redirect(`/review/${fields.providerProductId}?review=${feedback}`);
}

export async function resolveProviderProductVariantAction(formData: FormData) {
  await requireCurrentReviewSchema();
  const providerProductId = formText(formData, "providerProductId");
  const candidateKey = formText(formData, "candidateKey");

  if (!providerProductId || !candidateKey) {
    redirect(`/review/${providerProductId || "unknown"}?review=variant-error`);
  }

  let repository;

  try {
    repository = getProviderProductReviewRuntime()
      .variantReviewResolutionRepository;
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      notFound();
    }

    throw error;
  }

  let feedback: "variant-resolved" | "variant-unchanged";

  try {
    const result = await resolveProviderProductMotorVariant({
      repository,
      providerProductId,
      candidateKey,
    });
    feedback = result.changed ? "variant-resolved" : "variant-unchanged";
  } catch (error) {
    if (error instanceof ProviderProductVariantReviewResolutionError) {
      redirect(`/review/${providerProductId}?review=variant-error`);
    }

    throw error;
  }

  revalidatePath("/review");
  revalidatePath(`/review/${providerProductId}`);
  revalidatePath(`/review/${providerProductId}/publication`);
  redirect(`/review/${providerProductId}?review=${feedback}`);
}

export async function cancelProviderProductVariantResolutionAction(
  formData: FormData,
) {
  await requireCurrentReviewSchema();
  const providerProductId = formText(formData, "providerProductId");

  if (!providerProductId) {
    redirect("/review?review=variant-error");
  }

  let repository;

  try {
    repository = getProviderProductReviewRuntime()
      .variantReviewResolutionRepository;
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      notFound();
    }

    throw error;
  }

  try {
    await cancelProviderProductMotorVariantResolution({
      repository,
      providerProductId,
    });
  } catch (error) {
    if (error instanceof ProviderProductVariantReviewResolutionError) {
      redirect(`/review/${providerProductId}?review=variant-error`);
    }

    throw error;
  }

  revalidatePath("/review");
  revalidatePath(`/review/${providerProductId}`);
  revalidatePath(`/review/${providerProductId}/publication`);
  redirect(`/review/${providerProductId}?review=variant-cancelled`);
}
