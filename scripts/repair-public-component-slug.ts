import postgres from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { renamePublishedComponentSlug } from "../src/server/public-component-slug-repair";
import { parsePublicComponentSlugRepairCliArgs } from "../src/server/public-component-slug-repair/public-component-slug-repair-cli";
import { createPostgresPublicComponentSlugRepairRepository } from "../src/server/public-component-slug-repair/postgres-public-component-slug-repair-repository";

function loadLocalEnvironment() {
  for (const path of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(path);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "";

      if (code !== "ENOENT") {
        throw error;
      }
    }
  }
}

async function main() {
  loadLocalEnvironment();
  const cli = parsePublicComponentSlugRepairCliArgs(process.argv.slice(2));
  const config = loadProductIngestionDatabaseConfig(process.env);

  if (!isLocalProductIngestionDatabase(config)) {
    throw new Error("Réparation refusée : DATABASE_URL doit être locale.");
  }

  const sql = postgres(config.databaseUrl, { max: 1 });

  try {
    const preflight = await sql`
      select
        component.id as component_id,
        component.brand,
        component.model,
        component.slug as current_slug,
        component.catalog_status,
        category.slug as category,
        publication.id as publication_id,
        publication.publication_status,
        publication.provider_product_id,
        source_event.id as structured_source_event_id,
        source_event.revision as structured_source_revision,
        (
          select count(*)::integer
          from public.components collision
          where collision.slug = ${cli.repair.newSlug}
            and collision.id <> component.id
        ) as canonical_slug_collisions,
        (
          select count(*)::integer
          from public.component_slug_aliases alias
          where alias.alias_slug in (
            ${cli.repair.expectedOldSlug},
            ${cli.repair.newSlug}
          )
        ) as alias_collisions
      from public.components component
      join public.component_categories category
        on category.id = component.category_id
      left join private.provider_product_publications publication
        on publication.id = ${cli.repair.publicationId}
        and publication.public_component_id = component.id
      left join private.provider_product_structured_spec_source_events source_event
        on source_event.id = publication.structured_spec_source_event_id
        and source_event.provider_product_id = publication.provider_product_id
      where component.id = ${cli.repair.componentId}
    `;

    console.info(JSON.stringify({ mode: cli.dryRun ? "dry-run" : "execute", preflight }, null, 2));

    const result = await renamePublishedComponentSlug({
      repository: createPostgresPublicComponentSlugRepairRepository({
        config,
        sql,
      }),
      input: cli.repair,
      dryRun: cli.dryRun,
    });

    console.info(JSON.stringify({ ok: true, result }, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Réparation impossible.",
      },
      null,
      2,
    ),
  );
  process.exitCode = 1;
});
