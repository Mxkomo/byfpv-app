// Section 4 of the catalog export (the ACCEPTED variant-level offers) as ONE
// statement for the Supabase SQL Editor, which keeps nothing between
// statements. Every listing is read
// again with the SKU API first: an offer is exported only when its listing
// is still served AND its variant is on it, at the price and label of that
// read; a dead listing or variant is left out and listed in the file header.
// --exclude a,b: listings (external_product_id) kept out on purpose.
// --only a,b: only these listings (a small export of one decided offer).
// Reads the LOCAL database and the AliExpress API; writes only the file.
//
//   node --env-file=.env.local --import tsx scripts/export-variant-offers-cloud-sql.ts \
//     --out scripts/cloud/variant-offers-YYYY-MM-DD.sql [--exclude 1005…,1005…] [--only 1005…]

import { writeFile } from "node:fs/promises";
import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { isAliExpressMissingSkuError } from "../src/server/aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../src/server/aliexpress/aliexpress-retry";
import type { AliExpressSkuListing } from "../src/server/aliexpress/aliexpress-sku";
import { createPostgresVariantOfferProposals } from "../src/server/offer-matching/postgres-variant-offer-proposals";
import { type ExportedVariantOffer, variantOffersCloudStatement } from "../src/server/offer-matching/variant-offer-cloud-sql";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";

const CALL_INTERVAL_MS = 2_500;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

type ListingRead = { status: "found"; listing: AliExpressSkuListing; readAt: Date } | { status: "missing" | "error"; readAt: Date };

async function main() {
  const out = arg("out");
  if (!out) throw new Error("--out <fichier.sql> requis");
  const ids = (name: string) => new Set((arg(name) ?? "").split(",").map((id) => id.trim()).filter(Boolean));
  const excluded = ids("exclude");
  const only = ids("only");
  const dbConfig = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(dbConfig)) throw new Error("local database expected");
  const sql = postgres(dbConfig.databaseUrl, { max: 1 });
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });

  try {
    // Several accepted proposals on one (item, listing) — a variant accepted
    // again after the rules were tightened (Lollipop 4 V4: « MMCX-A », angled,
    // then « MMCX-S »): the latest is the item's offer, as accept() left it.
    const all = await createPostgresVariantOfferProposals(sql).listAccepted();
    const latest = new Map<string, (typeof all)[number]>();
    for (const proposal of all) {
      const pair = `${proposal.public_component_id ?? proposal.public_bundle_id} ${proposal.external_product_id} ${proposal.country_code}`;
      const kept = latest.get(pair);
      if (!kept || (proposal.decided_at?.getTime() ?? 0) > (kept.decided_at?.getTime() ?? 0)) latest.set(pair, proposal);
    }
    const accepted = [...latest.values()].filter((proposal) => only.size === 0 || only.has(proposal.external_product_id));
    const latestIds = new Set([...latest.values()].map((proposal) => proposal.id));
    const superseded = all.filter((proposal) => !latestIds.has(proposal.id) && (only.size === 0 || only.has(proposal.external_product_id)));
    const reads = new Map<string, ListingRead>();
    const offers: ExportedVariantOffer[] = [];
    const leftOut: string[] = superseded.map(
      (proposal) => `${proposal.target_slug} ${proposal.external_product_id} « ${proposal.variant_label} » : remplacée par une acceptation plus récente sur la même annonce`,
    );

    for (const proposal of accepted) {
      const name = `${proposal.target_slug} ${proposal.external_product_id} « ${proposal.variant_label} »`;
      if (excluded.has(proposal.external_product_id)) {
        leftOut.push(`${name} : exclue (--exclude)`);
        continue;
      }
      let read = reads.get(proposal.external_product_id);
      if (!read) {
        if (reads.size > 0) await sleep(CALL_INTERVAL_MS);
        try {
          const { result } = await withAliExpressCallLimitRetry(() =>
            client.getProductSkusForMarket({ productId: proposal.external_product_id, marketContext: { countryCode: "FR" } }),
          );
          read = { status: "found", listing: result, readAt: new Date() };
        } catch (error) {
          read = { status: isAliExpressMissingSkuError(error) ? "missing" : "error", readAt: new Date() };
        }
        reads.set(proposal.external_product_id, read);
      }
      if (read.status !== "found") {
        leftOut.push(`${name} : ${read.status === "missing" ? "annonce inconnue de l'API SKU (morte)" : "API SKU en erreur, non vérifiée"}`);
        continue;
      }
      const variant = read.listing.variants.find((candidate) => candidate.skuId === proposal.sku_id);
      const amount = variant ? Number(variant.salePrice) : Number.NaN;
      if (!variant || !Number.isFinite(amount) || amount <= 0 || variant.currency !== "EUR") {
        leftOut.push(`${name} : ${variant ? `prix illisible (${variant.salePrice ?? "—"} ${variant.currency ?? ""})` : "variante absente de l'annonce (morte)"}`);
        continue;
      }
      offers.push({
        proposalId: proposal.id,
        kind: proposal.public_bundle_id ? "bundle" : "component",
        slug: proposal.target_slug,
        category: proposal.target_category,
        externalProductId: proposal.external_product_id,
        skuId: proposal.sku_id,
        countryCode: proposal.country_code,
        listingTitle: read.listing.title ?? proposal.listing_title,
        variantLabel: variant.label,
        variantProperties: variant.properties,
        priceAmount: amount.toFixed(2),
        priceCurrency: variant.currency,
        affiliateUrl: proposal.affiliate_url,
        packUnitCount: proposal.pack_unit_count,
        snapshot: { source: "aliexpress.affiliate.product.sku.detail.get", ship_to_country: "FR", target_language: "EN", ...read.listing },
        readAt: read.readAt,
      });
      console.log(`  ✓ ${name} : ${proposal.price_amount ?? "—"} → ${amount.toFixed(2)} EUR`);
    }
    for (const line of leftOut) console.log(`  · ${line}`);

    const day = new Date().toISOString().slice(0, 10);
    const header = [
      `-- PREPARED, NOT APPLIED. Accepted variant-level offers (section 4 of the`,
      `-- catalog export) as ONE statement for the Supabase SQL Editor, generated`,
      `-- ${new Date().toISOString()} by scripts/export-variant-offers-cloud-sql.ts.`,
      `-- ${only.size ? `Only listing(s) ${[...only].join(", ")}` : `${all.length} accepted proposals locally`}: ${offers.length} exported, each`,
      `-- listing read again with the SKU API (price, label and date of that read);`,
      `-- ${leftOut.length} left out:`,
      ...leftOut.map((line) => `--   ${line}`),
      `-- Re-runnable: offers and variants are upserted (a re-run adds one more`,
      `-- ingestion run and snapshots).`,
      "",
    ].join("\n");
    await writeFile(out, `${header}\n${variantOffersCloudStatement(offers, `variant offers export ${day} (${offers.length} offers)`)}`);
    console.log(`\n${offers.length} offre(s) exportée(s), ${leftOut.length} écartée(s) → ${out} (préparé, non appliqué)`);
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
