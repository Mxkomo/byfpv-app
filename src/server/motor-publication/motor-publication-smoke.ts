export const MOTOR_PUBLICATION_SMOKE_USES_REMOTE_DB = false;

export function isMotorPublicationSmokeEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.MOTOR_PUBLICATION_SMOKE_ALLOW_DB_WRITE === "1";
}
