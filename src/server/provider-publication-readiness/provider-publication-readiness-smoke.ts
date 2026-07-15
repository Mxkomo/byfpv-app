export const PROVIDER_PUBLICATION_READINESS_SMOKE_USES_REMOTE_DB = false;

export function isProviderPublicationReadinessSmokeEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PROVIDER_PUBLICATION_READINESS_ALLOW_DB_READ === "1";
}
