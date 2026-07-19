"use server";

import { revalidatePath } from "next/cache";
import {
  executeProviderProductComponentPublicationAction,
  type ProviderProductComponentPublicationActionState,
} from "@/server/provider-product-component-publication-action";
import {
  createPostgresProviderProductComponentLifecycleService,
} from "@/server/provider-product-component-lifecycle";
import {
  assertProviderProductPublicationUiEnabled,
} from "@/server/provider-product-publication/provider-product-publication-ui-access";
import {
  getProviderProductReviewRuntime,
} from "@/server/provider-product-review/provider-product-review-runtime";

export async function submitProviderProductComponentPublicationAction(
  category: unknown,
  providerProductId: unknown,
  previousState: ProviderProductComponentPublicationActionState,
  formData: FormData,
): Promise<ProviderProductComponentPublicationActionState> {
  void previousState;

  assertProviderProductPublicationUiEnabled();

  const runtime = getProviderProductReviewRuntime();
  const lifecycleService =
    createPostgresProviderProductComponentLifecycleService({
      config: { databaseUrl: runtime.databaseUrl },
      sql: runtime.sql,
    });
  const result = await executeProviderProductComponentPublicationAction({
    category,
    providerProductId,
    formData,
    lifecycleService,
  });

  for (const path of result.revalidationPaths) {
    revalidatePath(path);
  }

  return result.state;
}
