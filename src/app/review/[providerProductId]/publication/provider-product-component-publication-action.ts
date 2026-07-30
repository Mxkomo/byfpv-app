"use server";

import { revalidatePath } from "next/cache";
import {
  executeProviderProductComponentPublicationAction,
  type ProviderProductComponentPublicationActionState,
} from "@/server/provider-product-component-publication-action";
import {
  createPostgresProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";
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
  assertProviderProductPublicationUiEnabled();

  const runtime = getProviderProductReviewRuntime();
  const config = { databaseUrl: runtime.databaseUrl };
  const lifecycleService =
    createPostgresProviderProductComponentLifecycleService({
      config,
      sql: runtime.sql,
    });
  const evaluationService =
    createPostgresProviderProductComponentPublicationEvaluationService({
      config,
      sql: runtime.sql,
    });
  const result = await executeProviderProductComponentPublicationAction({
    category,
    providerProductId,
    formData,
    lifecycleService,
    evaluationService,
    structuredSpecSourceRepository:
      runtime.structuredSpecSourceRepository,
    previousState,
  });

  for (const path of result.revalidationPaths) {
    revalidatePath(path);
  }

  return result.state;
}
