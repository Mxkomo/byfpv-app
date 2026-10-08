// Publication of the VALIDATED fiches of a review batch to the public
// catalog (antennas). LOCAL database only; dry run unless --apply. Never
// writes to the cloud: --cloud-sql <file> only PREPARES the SQL to apply
// there later (by a human), after the migrations it lists.
//
//   node --env-file=.env.local --conditions=react-server --import tsx scripts/publish-review-batch.ts \
//     --batch lot-antennes-mmcx-2026-10 [--skip L029] [--apply] [--cloud-sql <file>]
//
// For the cloud, prefer scripts/export-catalog-cloud-sql.ts: it carries every
// published component (with its finished name) and the validated offers.
//
// Planning and guards: src/server/review-candidate-publication. Images: the
// fiche's variant image from the Shopify product JSON (collector cache),
// checked with a polite HEAD request (robots.txt, 10 s per host).

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { politeFetch } from "../experiments/densification-extraction/fetcher";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";
import { catalogAntennaIdentity, type CatalogAntennaIdentity } from "../src/server/review-candidate-publication/catalog-duplicates";
import { planReviewCandidatePublication, type PlannedComponent } from "../src/server/review-candidate-publication/review-candidate-publication";
import { createPostgresReviewCandidateRepository } from "../src/server/review-candidates/postgres-review-candidate-repository";
import { isAllowedByRobots, parseRobots, type RobotsRules } from "../src/server/source-pages/robots";
import { isShopifyProductUrl, shopifyJsonUrl } from "../src/server/source-pages/shopify-product-text";

const USER_AGENT = "ByFPVBot/0.1 (catalog publication; +https://www.byfpv.com)";
const MIN_DELAY_MS = 10_000;

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

type ShopifyProduct = {
  image?: { src: string } | null;
  images?: Array<{ id: number; src: string }>;
  variants?: Array<{ title: string; image_id: number | null }>;
};

// The fiche's variant image, else the product's main image.
async function variantImage(url: string, variantTitles: readonly string[] | null) {
  if (!isShopifyProductUrl(url)) return null;
  const response = await politeFetch(shopifyJsonUrl(url));
  if (response.status !== 200) return null;
  const product = (JSON.parse(response.body) as { product: ShopifyProduct }).product;
  const imageId = product.variants?.find((variant) => variantTitles?.includes(variant.title) && variant.image_id)?.image_id;
  const src = product.images?.find((image) => image.id === imageId)?.src ?? product.image?.src ?? product.images?.[0]?.src ?? null;
  return src ? src.split("?")[0]! : null;
}

const robotsByOrigin = new Map<string, RobotsRules>();
const lastRequestAt = new Map<string, number>();
const imageChecks = new Map<string, { ok: true } | { ok: false; reason: string }>();

async function politely(host: string) {
  const wait = (lastRequestAt.get(host) ?? 0) + MIN_DELAY_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt.set(host, Date.now());
}

async function checkImage(url: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const known = imageChecks.get(url);
  if (known) return known;
  const { origin, host } = new URL(url);
  let robots = robotsByOrigin.get(origin);
  if (!robots) {
    await politely(host);
    const response = await fetch(`${origin}/robots.txt`, { headers: { "user-agent": USER_AGENT } });
    robots = response.status === 200 ? parseRobots(await response.text()) : { rules: [], crawlDelayS: null };
    robotsByOrigin.set(origin, robots);
  }
  let result: { ok: true } | { ok: false; reason: string };
  if (!isAllowedByRobots(robots, url)) {
    result = { ok: false, reason: "robots.txt interdit l'image" };
  } else {
    await politely(host);
    const response = await fetch(url, { method: "HEAD", headers: { "user-agent": USER_AGENT }, redirect: "follow" });
    const type = response.headers.get("content-type") ?? "";
    result =
      response.status !== 200
        ? { ok: false, reason: `HTTP ${response.status}` }
        : !type.startsWith("image/")
          ? { ok: false, reason: `type ${type || "inconnu"} (pas une image)` }
          : { ok: true };
  }
  imageChecks.set(url, result);
  return result;
}

function sqlLiteral(value: unknown) {
  if (value === null || value === undefined) return "null";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function cloudInsert(component: PlannedComponent) {
  return `insert into public.components (category_id, brand, model, slug, description, image_url, specifications, specification_provenance, price_cents, catalog_status, is_fixture)
select k.id, ${sqlLiteral(component.brand)}, ${sqlLiteral(component.model)}, ${sqlLiteral(component.slug)}, null, ${sqlLiteral(component.imageUrl)},
       ${sqlLiteral(JSON.stringify(component.specifications))}::jsonb, ${sqlLiteral(JSON.stringify(component.specificationProvenance))}::jsonb, null, 'active', false
from public.component_categories k where k.slug = 'video-antenna'
on conflict (slug) do nothing;`;
}

async function main() {
  const batch = arg("batch");
  const apply = process.argv.includes("--apply");
  const cloudSqlPath = arg("cloud-sql");
  // Fiches the reviewer still intends to change (e.g. --skip L029).
  const skip = new Set((arg("skip") ?? "").split(",").filter(Boolean));
  if (!batch) throw new Error("--batch is required");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected: this script never writes to the cloud");
  const sql = postgres(config.databaseUrl, { max: 1 });
  const repository = createPostgresReviewCandidateRepository({ sql });

  try {
    // Antennas already published from THIS batch are its own fiches: between
    // them only the same name counts (the takenSlugs check below), never the
    // loose family rule (Peano 90° is not the straight Peano).
    const catalogRows = (await sql`
      select c.brand, c.model, c.specifications
      from public.components c join public.component_categories k on k.id = c.category_id
      where k.slug = 'video-antenna' and c.catalog_status = 'active' and c.brand <> 'ByFPV Demo'
        and c.id not in (
          select p.public_component_id from private.review_candidate_publications p
          join private.review_candidates r on r.id = p.candidate_id where r.batch = ${batch}
        )
    `) as Array<{ brand: string; model: string; specifications: Record<string, unknown> }>;
    const catalog: CatalogAntennaIdentity[] = catalogRows.map(catalogAntennaIdentity);
    const takenSlugs = new Set(((await sql`select slug from public.components`) as Array<{ slug: string }>).map((row) => row.slug));
    const published = new Set(
      ((await sql`select candidate_id from private.review_candidate_publications`) as Array<{ candidate_id: string }>).map((row) => row.candidate_id),
    );

    const planned: Array<{ candidateId: string; label: string; component: PlannedComponent }> = [];
    const blocked: Array<{ label: string; reasons: string[] }> = [];
    for (const summary of await repository.listCandidates(batch)) {
      const detail = (await repository.getCandidate(summary.id))!;
      const label = `${String(detail.candidate.identity.sourceIds instanceof Array ? detail.candidate.identity.sourceIds[0] : "")} ${summary.targetLabel}`;
      const sourceId = String((detail.candidate.identity.sourceIds as string[] | undefined)?.[0] ?? "");
      if (skip.has(sourceId)) {
        blocked.push({ label, reasons: ["écartée à la demande (--skip)"] });
        continue;
      }
      if (published.has(summary.id)) {
        console.log(`= déjà publiée : ${label}`);
        continue;
      }
      if (summary.status !== "validated") {
        blocked.push({ label, reasons: [`fiche ${summary.status === "rejected" ? "rejetée" : "non validée"}`] });
        continue;
      }
      const source = detail.documents.find((document) => !document.sourceKey.startsWith("ajout-")) ?? detail.documents[0];
      const imageUrl = source ? await variantImage(source.url, source.variantTitles) : null;
      const imageCheck = imageUrl ? await checkImage(imageUrl) : null;
      const plan = planReviewCandidatePublication({
        candidate: { id: summary.id, category: summary.category, status: summary.status, identity: detail.candidate.identity },
        fields: detail.fields,
        imageUrl,
        imageCheck,
        catalog,
        takenSlugs,
      });
      if (!plan.ok) {
        blocked.push({ label, reasons: plan.reasons });
        continue;
      }
      // Within the batch, only the same name (slug) is a duplicate: the loose
      // family rule is for the EXISTING catalog ("Lollipop 4 V4" sold as
      // "Lollipop V4"); between new fiches it would merge distinct products
      // (Core 85mm vs 125mm, "Side Feed", "Long", "Straight").
      takenSlugs.add(plan.component.slug);
      planned.push({ candidateId: summary.id, label, component: plan.component });
    }

    console.log(`\nÀ publier : ${planned.length}`);
    for (const { label, component } of planned) {
      const marks = Object.entries(component.specificationProvenance).map(([field, entry]) => `${field}=${entry.provenance}`);
      console.log(`  + ${component.brand} ${component.model}  [${component.specifications.frequency_band}]${marks.length ? `  (${marks.join(", ")})` : ""}  ← ${label}`);
    }
    console.log(`Bloquées : ${blocked.length}`);
    for (const { label, reasons } of blocked) console.log(`  × ${label} — ${reasons.join(" ; ")}`);

    if (cloudSqlPath) {
      const migrations = ["20261007130000_add_component_specification_provenance.sql"];
      const body = [
        `-- PREPARED, NOT APPLIED. Publication of ${planned.length} reviewed antennas (batch ${batch}).`,
        `-- Generated ${new Date().toISOString()} by scripts/publish-review-batch.ts.`,
        "-- Apply to the cloud database by hand, AFTER the migrations:",
        ...migrations.map((name) => `--   supabase/migrations/${name}`),
        "-- and BEFORE deploying the code that reads components.specification_provenance.",
        "-- The review tables (private.review_candidate_*) are local only: no publication link is written here.",
        "",
        "begin;",
        "",
        ...planned.map(({ component }) => cloudInsert(component)),
        "",
        "commit;",
        "",
      ].join("\n");
      await mkdir(path.dirname(cloudSqlPath), { recursive: true });
      await writeFile(cloudSqlPath, body);
      console.log(`\nSQL cloud préparé (non appliqué) : ${cloudSqlPath}`);
    }

    if (!apply) {
      console.log("\nSimulation : rien n'est écrit (relancer avec --apply pour publier en local).");
      return;
    }
    await sql.begin(async (transaction) => {
      const [{ id: categoryId }] = (await transaction`select id from public.component_categories where slug = 'video-antenna'`) as Array<{ id: string }>;
      for (const { candidateId, component } of planned) {
        const [{ id }] = (await transaction`
          insert into public.components (category_id, brand, model, slug, description, image_url, specifications, specification_provenance, price_cents, catalog_status, is_fixture)
          values (${categoryId}, ${component.brand}, ${component.model}, ${component.slug}, null, ${component.imageUrl},
                  ${transaction.json(component.specifications as never)}, ${transaction.json(component.specificationProvenance as never)}, null, 'active', false)
          returning id
        `) as Array<{ id: string }>;
        await transaction`
          insert into private.review_candidate_publications (candidate_id, public_component_id, slug, specifications, specification_provenance, image_url)
          values (${candidateId}, ${id}, ${component.slug}, ${transaction.json(component.specifications as never)},
                  ${transaction.json(component.specificationProvenance as never)}, ${component.imageUrl})
        `;
      }
    });
    console.log(`\nPublié en local : ${planned.length} composant(s).`);
  } finally {
    await sql.end();
  }
}


main().catch((error) => {
  console.error(error);
  process.exit(1);
});
