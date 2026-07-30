import process from "node:process";

try {
  process.loadEnvFile(".env.local");
} catch {
  // The calling shell may already provide DATABASE_URL.
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL est requis pour publier les fixtures Review.");

const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
const database = new URL(databaseUrl);
if (!localHosts.has(database.hostname)) {
  throw new Error(`Refus de publier les fixtures Review sur une base non locale (${database.hostname}).`);
}

const baseUrl = process.env.BYFPV_LOCAL_APP_URL ?? "http://127.0.0.1:3000";
const appUrl = new URL(baseUrl);
if (!localHosts.has(appUrl.hostname)) {
  throw new Error(`BYFPV_LOCAL_APP_URL doit viser localhost (${appUrl.hostname}).`);
}

const response = await fetch(new URL("/api/internal/review-fixtures/publish", appUrl), {
  method: "POST",
  headers: { "x-byfpv-local-fixture-command": "review-fixtures" },
});
const payload = await response.json();
if (!response.ok || !payload.ok) {
  throw new Error(payload.message ?? "Publication des fixtures Review impossible.");
}

for (const outcome of payload.outcomes) {
  console.log(`${outcome.category}: ${outcome.status}${outcome.slug ? ` (${outcome.slug})` : ""}`);
}
