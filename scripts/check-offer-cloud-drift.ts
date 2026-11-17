// Offers accepted in the local database and still missing from the cloud
// (or still at the listing level there) more than 2 days after their
// acceptance — src/server/offer-matching/offer-cloud-drift.ts. Read-only on
// both sides: the local database, and the cloud's public REST API with the
// publishable key. Exit code 1 when anything drifts, so a deploy checklist
// step can't pass over it.
//
//   npm run offers:cloud-drift

import postgres from "postgres";
import { createCloudGet } from "../src/server/offer-matching/catalog-offer-proposals";
import { OFFER_CLOUD_DRIFT_GRACE_DAYS, OFFER_CLOUD_DRIFT_PROBLEM_LABELS } from "../src/server/offer-matching/offer-cloud-drift";
import { checkOfferCloudDrift } from "../src/server/offer-matching/offer-cloud-drift-check";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";

async function main() {
  const url = process.env.CLOUD_SUPABASE_URL;
  const key = process.env.CLOUD_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("CLOUD_SUPABASE_URL et CLOUD_SUPABASE_PUBLISHABLE_KEY sont requis.");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("DATABASE_URL doit être la base locale.");
  const sql = postgres(config.databaseUrl, { max: 1 });
  try {
    const { drift, recentCount } = await checkOfferCloudDrift({ sql, get: createCloudGet(url, key) });
    for (const offer of drift) {
      console.log(
        `${offer.since.toISOString().slice(0, 10)}  ${offer.kind === "bundle" ? "stack" : "composant"} ${offer.slug} ${offer.externalProductId} ` +
          `(${offer.offerScope === "variant" ? "variante" : "annonce"}${offer.acceptedAt ? "" : ", aucune acceptation enregistrée"}) : ` +
          OFFER_CLOUD_DRIFT_PROBLEM_LABELS[offer.problem],
      );
    }
    console.log(
      `\n${drift.length} offre(s) locale(s) en dérive depuis plus de ${OFFER_CLOUD_DRIFT_GRACE_DAYS} jours` +
        (recentCount ? ` ; ${recentCount} autre(s) acceptée(s) depuis moins de ${OFFER_CLOUD_DRIFT_GRACE_DAYS} jours, pas encore signalée(s)` : "") +
        (drift.length ? " → exporter (scripts/export-variant-offers-cloud-sql.ts, scripts/export-catalog-cloud-sql.ts) ou retirer en local." : "."),
    );
    if (drift.length) process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
});
