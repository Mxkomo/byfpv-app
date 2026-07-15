import "server-only";

import { ProviderProductReviewUiAccessError } from "../provider-product-review/provider-product-review-ui-access";

export function isProviderProductPublicationUiEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED === "1";
}

export function assertProviderProductPublicationUiEnabled(
  environment: Record<string, string | undefined> = process.env,
) {
  if (!isProviderProductPublicationUiEnabled(environment)) {
    throw new ProviderProductReviewUiAccessError(
      "disabled",
      "Publication fournisseur désactivée.",
    );
  }
}
