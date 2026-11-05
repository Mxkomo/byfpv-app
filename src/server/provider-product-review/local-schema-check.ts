import { readdir } from "node:fs/promises";
import path from "node:path";
import { redirect } from "next/navigation";
import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { pendingMigrations, type LocalSchemaStatus } from "./local-schema-status";

// The review tools (/review) write to the LOCAL database: a schema behind the
// repository's migrations fails in the middle of a validation (2026-11-05:
// « column "missing_product_streak" does not exist » while accepting a
// variant offer). Checked when a review page opens and before every review
// action: the migrations of supabase/migrations not recorded in the local
// history (supabase_migrations.schema_migrations) are listed instead.
// Cached 30 s per database, so a page load costs at most one small query.

const CACHE_MS = 30_000;

declare global {
  var byfpvLocalSchemaCheck: { databaseUrl: string; at: number; status: LocalSchemaStatus } | undefined;
}

export async function checkLocalReviewSchema(environment: Record<string, string | undefined> = process.env): Promise<LocalSchemaStatus | null> {
  // Same gate as the review runtimes (provider-product-review-ui-access.ts),
  // read directly: outside it the review pages answer 404 on their own.
  if (environment.PROVIDER_PRODUCT_REVIEW_UI_ENABLED !== "1") return null;
  let databaseUrl: string;
  try {
    const config = loadProductIngestionDatabaseConfig(environment);
    if (!isLocalProductIngestionDatabase(config)) return null;
    databaseUrl = config.databaseUrl;
  } catch {
    return null;
  }
  const cached = globalThis.byfpvLocalSchemaCheck;
  if (cached && cached.databaseUrl === databaseUrl && Date.now() - cached.at < CACHE_MS) return cached.status;

  let status: LocalSchemaStatus;
  const sql = postgres(databaseUrl, { max: 1, connect_timeout: 5 });
  try {
    const files = (await readdir(path.join(process.cwd(), "supabase", "migrations"))).filter((name) => name.endsWith(".sql"));
    const applied = (await sql`select version from supabase_migrations.schema_migrations`) as Array<{ version: string }>;
    status = pendingMigrations({ files, applied: applied.map((row) => row.version) });
  } catch (error) {
    status = { ok: false, missing: [], error: error instanceof Error ? error.message : String(error) };
  } finally {
    await sql.end({ timeout: 2 });
  }
  globalThis.byfpvLocalSchemaCheck = { databaseUrl, at: Date.now(), status };
  return status;
}

/** First line of every review server action: never write to a schema behind
 * the migrations — back to /review, which says which ones are missing. */
export async function requireCurrentReviewSchema() {
  const status = await checkLocalReviewSchema();
  if (status && !status.ok) redirect("/review");
}
