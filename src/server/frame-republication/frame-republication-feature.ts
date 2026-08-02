import "server-only";

import { ProviderProductReviewUiAccessError } from "../provider-product-review/provider-product-review-ui-access";

export function isFrameRepublicationUiEnabled(
  environment: Record<string, string | undefined> = process.env,
) {
  return environment.PROVIDER_PRODUCT_REPUBLICATION_UI_ENABLED === "1";
}

export function assertFrameRepublicationUiEnabled(
  environment: Record<string, string | undefined> = process.env,
) {
  if (!isFrameRepublicationUiEnabled(environment)) {
    throw new ProviderProductReviewUiAccessError(
      "disabled",
      "Republication fournisseur désactivée.",
    );
  }
}
