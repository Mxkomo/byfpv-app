const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export function assertLocalFixtureRequest(request: Request) {
  const databaseUrl = process.env.DATABASE_URL;
  const requestUrl = new URL(request.url);

  if (
    process.env.NODE_ENV === "production" ||
    request.headers.get("x-byfpv-local-fixture-command") !== "review-fixtures" ||
    !databaseUrl ||
    !LOCAL_HOSTS.has(new URL(databaseUrl).hostname) ||
    !LOCAL_HOSTS.has(requestUrl.hostname)
  ) {
    throw new Error("Les fixtures Review ne peuvent être publiées que localement.");
  }
}
