import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getOfferMatches } from "@/server/offer-matching/offer-matches-runtime";
import type { OfferMatchRow } from "@/server/offer-matching/postgres-offer-matches";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { ReviewBadge, ReviewEmptyState, ReviewMetric, ReviewPanel } from "../review-ui-components";
import { acceptOfferMatchAction, rejectOfferMatchAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Offres à valider | Revue ByFPV",
  robots: { index: false, follow: false },
};

const BUTTON =
  "inline-flex min-h-10 items-center justify-center rounded-lg border px-3 py-1.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]";
const PRIMARY = `${BUTTON} border-[var(--byfpv-accent)] bg-[var(--byfpv-accent)] text-[var(--byfpv-bg)] hover:brightness-110`;
const SECONDARY = `${BUTTON} border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)]`;

function matchesOr404() {
  try {
    return getOfferMatches();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) notFound();
    throw error;
  }
}

const DETAIL_LABELS: Record<string, string> = {
  familyCoverage: "mots de famille",
  connector: "connecteur",
  polarization: "polarisation",
  band: "bande",
};

function Details({ match }: { match: OfferMatchRow }) {
  const details = match.score_details as {
    familyCoverage?: number;
    missingFamilyWords?: string[];
    connector?: string;
    polarization?: string;
    band?: string;
    otherGeneration?: string[];
  };
  return (
    <ul className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--byfpv-muted)]">
      <li>
        {DETAIL_LABELS.familyCoverage} : {Math.round((details.familyCoverage ?? 0) * 100)} %
        {details.missingFamilyWords?.length ? ` (manque ${details.missingFamilyWords.join(", ")})` : ""}
      </li>
      <li>· {DETAIL_LABELS.connector} : {details.connector}</li>
      <li>· {DETAIL_LABELS.polarization} : {details.polarization}</li>
      <li>· {DETAIL_LABELS.band} : {details.band}</li>
      {details.otherGeneration?.length ? <li>· autre génération : {details.otherGeneration.join(", ")}</li> : null}
    </ul>
  );
}

export default async function ReviewOffersPage() {
  const matches = matchesOr404();
  const [pending, counts] = await Promise.all([matches.listToValidate(), matches.counts()]);
  const count = (decision: string, status: string) => counts.find((row) => row.decision === decision && row.status === status)?.count ?? 0;
  const byComponent = new Map<string, OfferMatchRow[]>();
  for (const match of pending) byComponent.set(match.public_component_id, [...(byComponent.get(match.public_component_id) ?? []), match]);

  return (
    <main className="px-4 py-8 sm:px-8 lg:py-10">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <header className="max-w-4xl">
          <p className="text-sm font-bold uppercase tracking-[0.1em] text-[var(--byfpv-accent-text)]">Rattachement des offres</p>
          <h1 className="mt-3 text-3xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-4xl">Offres à valider</h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-[var(--byfpv-muted)]">
            Annonces AliExpress trouvées par l’API affiliée pour les composants publiés, dont le rapprochement est incertain
            (annonce multi-variantes, mot de famille manquant…). Rattachées au niveau de l’annonce tant que l’accès aux SKU
            n’est pas accordé : le site affiche le « prix de l’annonce ».
          </p>
        </header>

        <section className="grid gap-3 sm:grid-cols-4" aria-label="Compteurs">
          <ReviewMetric label="À valider" value={String(count("to-validate", "pending"))} emphasized />
          <ReviewMetric label="Validées" value={String(count("to-validate", "accepted"))} />
          <ReviewMetric label="Rejetées" value={String(count("to-validate", "rejected"))} />
          <ReviewMetric label="Rattachées automatiquement" value={String(count("auto", "accepted"))} />
        </section>

        {pending.length === 0 ? (
          <ReviewEmptyState>Aucune offre à valider : tous les rapprochements incertains ont été traités.</ReviewEmptyState>
        ) : (
          [...byComponent.values()].map((componentMatches) => (
            <ReviewPanel key={componentMatches[0]!.public_component_id} as="section">
              <h2 className="text-xl font-bold text-[var(--byfpv-text)]">
                <Link href={`/builder/components/video-antenna/${componentMatches[0]!.component_slug}`} className="hover:underline" target="_blank">
                  {componentMatches[0]!.component_name}
                </Link>
              </h2>
              <div className="mt-4 grid gap-3">
                {componentMatches.map((match) => (
                  <article key={match.id} id={`match-${match.id}`} className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <a href={match.product_url ?? "#"} target="_blank" rel="noreferrer" className="font-semibold text-[var(--byfpv-text)] hover:underline">
                          {match.title}
                        </a>
                        <Details match={match} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ReviewBadge tone={Number(match.score) >= 0.85 ? "success" : "warning"}>score {Number(match.score).toFixed(2)}</ReviewBadge>
                        <span className="font-bold text-[var(--byfpv-text)]">
                          {match.price_amount ? `${match.price_amount} ${match.price_currency}` : "prix inconnu"}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <form action={acceptOfferMatchAction}>
                        <input type="hidden" name="matchId" value={match.id} />
                        <button type="submit" className={PRIMARY}>
                          Valider ce rapprochement
                        </button>
                      </form>
                      <form action={rejectOfferMatchAction}>
                        <input type="hidden" name="matchId" value={match.id} />
                        <button type="submit" className={SECONDARY}>
                          Rejeter
                        </button>
                      </form>
                    </div>
                  </article>
                ))}
              </div>
            </ReviewPanel>
          ))
        )}
      </div>
    </main>
  );
}
