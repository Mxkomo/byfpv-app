import { afterEach, describe, expect, it, vi } from "vitest";
import { assertLocalFixtureRequest } from "./local-fixture-request-guard";

const originalDatabaseUrl = process.env.DATABASE_URL;
const originalNodeEnv = process.env.NODE_ENV;

function request(url = "http://127.0.0.1:3000/api/internal/review-fixtures/publish", header = "review-fixtures") {
  return new Request(url, {
    method: "POST",
    headers: header === "" ? {} : { "x-byfpv-local-fixture-command": header },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  const environment = process.env as Record<string, string | undefined>;
  if (originalDatabaseUrl === undefined) delete environment.DATABASE_URL;
  else environment.DATABASE_URL = originalDatabaseUrl;
  if (originalNodeEnv === undefined) delete environment.NODE_ENV;
  else environment.NODE_ENV = originalNodeEnv;
});

describe("review fixtures local publication route guard", () => {
  it("accepts only the explicit local contract", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:54322/postgres");

    expect(() => assertLocalFixtureRequest(request())).not.toThrow();
  });

  it.each([
    ["production", "postgresql://postgres:postgres@127.0.0.1:54322/postgres", request()],
    ["development", "postgresql://postgres:postgres@127.0.0.1:54322/postgres", request(undefined, "")],
    ["development", "postgresql://postgres:postgres@127.0.0.1:54322/postgres", request(undefined, "wrong")],
    ["development", "postgresql://postgres:postgres@example.com:5432/postgres", request()],
    ["development", "postgresql://postgres:postgres@127.0.0.1:54322/postgres", request("http://example.com/api/internal/review-fixtures/publish")],
  ])("rejects an unsafe invocation", (nodeEnv, databaseUrl, unsafeRequest) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("DATABASE_URL", databaseUrl);

    expect(() => assertLocalFixtureRequest(unsafeRequest)).toThrow(
      "Les fixtures Review ne peuvent être publiées que localement.",
    );
  });
});
