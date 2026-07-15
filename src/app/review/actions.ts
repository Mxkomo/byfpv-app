"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { reviewProviderProduct } from "@/server/provider-product-review/provider-product-review";
import { ProviderProductReviewError } from "@/server/provider-product-review/provider-product-review-errors";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { parseReviewActionFields } from "./provider-product-review-ui";

export async function changeProviderProductReviewStatusAction(formData: FormData) {
  let repository;

  try {
    repository = getProviderProductReviewRuntime().repository;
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

  let feedback: "updated" | "unchanged";

  try {
    const result = await reviewProviderProduct({
      repository,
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
