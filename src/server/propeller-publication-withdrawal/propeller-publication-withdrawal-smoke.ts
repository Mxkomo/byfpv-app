export const PROPELLER_PUBLICATION_WITHDRAWAL_SMOKE_USES_REMOTE_DB = false;

export function isPropellerPublicationWithdrawalSmokeEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PROPELLER_PUBLICATION_WITHDRAWAL_SMOKE_ALLOW_DB_WRITE === "1";
}
