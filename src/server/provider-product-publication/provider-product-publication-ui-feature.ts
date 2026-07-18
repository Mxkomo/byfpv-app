export function isProviderProductPublicationUiFeatureEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED === "1";
}

export function isProviderProductWithdrawalUiFeatureEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED === "1";
}

export function canUseProviderProductWithdrawalUiFeature(
  environment: Record<string, string | undefined>,
) {
  return (
    isProviderProductPublicationUiFeatureEnabled(environment) &&
    isProviderProductWithdrawalUiFeatureEnabled(environment)
  );
}
