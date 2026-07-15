export const PROPELLER_PUBLICATION_SMOKE_USES_REMOTE_DB = false;

export function isPropellerPublicationSmokeEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PROPELLER_PUBLICATION_SMOKE_ALLOW_DB_WRITE === "1";
}
