import type { ReactNode } from "react";
import { checkReviewOfferCloudDrift } from "@/server/offer-matching/offer-cloud-drift-check";
import { checkLocalReviewSchema } from "@/server/provider-product-review/local-schema-check";
import { OfferCloudDriftBanner } from "./offer-cloud-drift-banner";

// The review tools write to the local database: when its schema is behind the
// repository's migrations, say so here instead of failing in the middle of a
// validation (src/server/provider-product-review/local-schema-check.ts).
// Offers accepted here and still missing from the cloud are listed above the
// tools (src/server/offer-matching/offer-cloud-drift.ts).
export default async function ReviewLayout({ children }: { children: ReactNode }) {
  const schema = await checkLocalReviewSchema();
  const drift = schema && !schema.ok ? null : await checkReviewOfferCloudDrift();
  return (
    <div
      data-testid="review-layout-surface"
      className="byfpv-builder-page min-h-screen overflow-x-clip bg-[var(--byfpv-bg)]"
    >
      {schema && !schema.ok ? (
        <LocalSchemaBehind missing={schema.missing} error={schema.error} />
      ) : (
        <>
          <OfferCloudDriftBanner status={drift} />
          {children}
        </>
      )}
    </div>
  );
}

function LocalSchemaBehind({ missing, error }: { missing: string[]; error?: string }) {
  return (
    <main className="px-4 py-8 sm:px-8 lg:py-10">
      <section
        role="alert"
        className="mx-auto max-w-[900px] rounded-2xl border border-[color:var(--byfpv-danger)]/40 bg-[color:var(--byfpv-danger)]/10 p-6 text-[var(--byfpv-text)]"
      >
        <h1 className="text-2xl font-bold">Base locale en retard sur les migrations</h1>
        {error ? (
          <p className="mt-3 text-sm leading-6">
            L’historique des migrations de la base locale est illisible ({error}). Les outils de revue restent fermés tant qu’il
            ne l’est pas.
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6">
              {missing.length} migration{missing.length > 1 ? "s" : ""} du dépôt {missing.length > 1 ? "ne sont" : "n’est"} pas
              appliquée{missing.length > 1 ? "s" : ""} à la base locale. Les outils de revue restent fermés : une validation
              échouerait au milieu de son écriture.
            </p>
            <ul className="mt-3 list-disc pl-6 font-mono text-sm">
              {missing.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-4 text-sm leading-6">
          Sans <code>db reset</code> (la base locale contient les données du pipeline) : sauvegarder d’abord (
          <code>pg_dump &quot;$DATABASE_URL&quot; -Fc -f sauvegarde.dump</code>), puis{" "}
          <code>npx supabase migration up --local</code>, qui n’applique et n’enregistre que les migrations en attente. Recharger
          ensuite cette page.
        </p>
      </section>
    </main>
  );
}
