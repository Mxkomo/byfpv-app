// Health of every reference build against a real catalog (READ ONLY: the
// public Supabase API, RLS applies — exactly what a visitor's page reads).
// Run after each offer refresh; fails when a build is no longer "healthy",
// listing each part that degraded it, so the page's partial or under-review
// state never goes unnoticed.
//
//   npm run reference-builds:check              # local Supabase (.env.local NEXT_PUBLIC_*)
//   REFERENCE_BUILDS_TARGET=cloud npm run reference-builds:check   # CLOUD_SUPABASE_* (.env.local)
//   REFERENCE_BUILDS_LINES=1 …   # also prints every line: part, state, offer id, unit price, lot

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";

try {
  process.loadEnvFile(".env.local");
} catch {
  // CI-style environment: variables already set.
}
const target = process.env.REFERENCE_BUILDS_TARGET === "cloud" ? "cloud" : "local";
const url = target === "cloud" ? process.env.CLOUD_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  target === "cloud"
    ? process.env.CLOUD_SUPABASE_PUBLISHABLE_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
process.env.NEXT_PUBLIC_SUPABASE_URL = url;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key;

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () =>
    createSupabaseClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, getAll: () => [] }) }));

it(`builds de référence sains (${target})`, async () => {
  expect(url, "URL Supabase manquante").toBeTruthy();
  const { REFERENCE_BUILDS } = await import("@/features/reference-builds/reference-builds");
  const { evaluateReferenceBuild } = await import("@/features/reference-builds/reference-build-health");
  const { loadBuilderCatalogs } = await import("@/app/[locale]/builder/load-builder-catalogs");
  const { createFrenchCompatTranslator } = await import("@/app/[locale]/builder/builder-component-comparison");
  const { loadBestBuilderPublicMarketOffers } = await import("@/server/builder-public-market-offers/builder-public-market-offers");
  const { createPostgresBuilderPublicMarketOffersRepository } = await import(
    "@/server/builder-public-market-offers/postgres-builder-public-market-offers-repository"
  );

  const catalogs = await loadBuilderCatalogs();
  const marketOffers = await loadBestBuilderPublicMarketOffers({
    repository: createPostgresBuilderPublicMarketOffersRepository(),
    market: "FR",
  });
  const problems: string[] = [];

  for (const build of REFERENCE_BUILDS) {
    const evaluation = evaluateReferenceBuild({
      build,
      catalogs,
      marketOffers,
      now: new Date(),
      t: createFrenchCompatTranslator(),
    });
    console.info(
      `${build.id}: ${evaluation.status}, ${evaluation.compatibleCheckCount}/${evaluation.checkCount} contrôles, ` +
        (evaluation.totalCents !== null
          ? `total ${evaluation.totalCents / 100} €`
          : `sous-total ${evaluation.partialSubtotal.cents / 100} € (${evaluation.partialSubtotal.pricedCount}/${evaluation.partialSubtotal.requiredCount})`),
    );
    if (process.env.REFERENCE_BUILDS_LINES === "1") {
      for (const entry of evaluation.lines) {
        const offer = entry.offer;
        console.info(
          `  ${entry.line.slug.padEnd(18)} ${String(entry.line.componentSlug).padEnd(40)} ${entry.state.padEnd(15)}` +
            ` offre ${offer?.id ?? "—"} ${offer?.priceCents != null ? `${offer.priceCents / 100} €` : "—"}` +
            ` lot ${offer?.packUnitCount ?? "—"} requis ${offer?.requiredUnitCount ?? "—"}${entry.optional ? " (option)" : ""}`,
        );
      }
    }
    if (evaluation.status === "healthy") continue;
    for (const slot of evaluation.missingComponents) problems.push(`${build.id}: ${slot} retiré du catalogue`);
    for (const check of evaluation.result.compatibilityChecks) {
      if (check.compatibilityStatus !== "compatible") {
        problems.push(`${build.id}: ${check.label} → ${check.compatibilityStatus}`);
      }
    }
    for (const entry of evaluation.lines) {
      if (!entry.optional && entry.state !== "ok") {
        problems.push(`${build.id}: ${entry.line.slug} ${entry.line.componentSlug} → ${entry.state}`);
      }
    }
  }

  expect(problems, problems.join("\n")).toEqual([]);
}, 60_000);
