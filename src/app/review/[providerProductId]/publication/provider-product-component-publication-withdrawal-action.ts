"use server";

import { revalidatePath } from "next/cache";
import {
  executeProviderProductComponentPublicationWithdrawalAction,
  type ProviderProductComponentPublicationWithdrawalActionState,
} from "@/server/provider-product-component-publication-withdrawal-action";
import type {
  AvailableComponentPublicationWithdrawalCategory,
} from "@/server/component-publication-withdrawal-registry";
import {
  createPostgresProviderProductComponentLifecycleService,
} from "@/server/provider-product-component-lifecycle";
import {
  assertProviderProductWithdrawalUiEnabled,
} from "@/server/provider-product-publication/provider-product-publication-ui-access";
import {
  getProviderProductReviewRuntime,
} from "@/server/provider-product-review/provider-product-review-runtime";

export async function submitProviderProductComponentPublicationWithdrawalAction(
  category: AvailableComponentPublicationWithdrawalCategory,
  providerProductId: string,
  publicComponentHref: string | null,
  previousState: ProviderProductComponentPublicationWithdrawalActionState,
  formData: FormData,
): Promise<ProviderProductComponentPublicationWithdrawalActionState> {
  void previousState;

  assertProviderProductWithdrawalUiEnabled();

  const runtime = getProviderProductReviewRuntime();
  const lifecycleService =
    createPostgresProviderProductComponentLifecycleService({
      config: { databaseUrl: runtime.databaseUrl },
      sql: runtime.sql,
    });
  const result =
    await executeProviderProductComponentPublicationWithdrawalAction({
      category,
      providerProductId,
      publicComponentHref,
      formData,
      lifecycleService,
    });

  for (const path of result.revalidationPaths) {
    revalidatePath(path);
  }

  return result.state;
}
