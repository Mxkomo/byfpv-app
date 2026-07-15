export const PROVIDER_PRODUCT_PUBLICATION_SMOKE_USES_REMOTE_DB = false;

export function isProviderProductPublicationSmokeEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PROVIDER_PRODUCT_PUBLICATION_ALLOW_DB_WRITE === "1";
}
