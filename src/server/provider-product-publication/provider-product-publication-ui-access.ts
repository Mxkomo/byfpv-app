import "server-only";

import { ProviderProductReviewUiAccessError } from "../provider-product-review/provider-product-review-ui-access";
import {
  canUseProviderProductWithdrawalUiFeature,
  isProviderProductPublicationUiFeatureEnabled,
  isProviderProductWithdrawalUiFeatureEnabled,
} from "./provider-product-publication-ui-feature";

export function isProviderProductPublicationUiEnabled(
  environment: Record<string, string | undefined>,
) {
  return isProviderProductPublicationUiFeatureEnabled(environment);
}

export function isProviderProductWithdrawalUiEnabled(
  environment: Record<string, string | undefined> = process.env,
) {
  return isProviderProductWithdrawalUiFeatureEnabled(environment);
}

export function canUseProviderProductWithdrawalUi(
  environment: Record<string, string | undefined> = process.env,
) {
  return canUseProviderProductWithdrawalUiFeature(environment);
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

export function assertProviderProductWithdrawalUiEnabled(
  environment: Record<string, string | undefined> = process.env,
) {
  if (!canUseProviderProductWithdrawalUi(environment)) {
    throw new ProviderProductReviewUiAccessError(
      "disabled",
      "Retrait fournisseur désactivé.",
    );
  }
}
