export const FRAME_PUBLICATION_SMOKE_USES_REMOTE_DB = false;

export function isFramePublicationSmokeEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.FRAME_PUBLICATION_SMOKE_ALLOW_DB_WRITE === "1";
}
