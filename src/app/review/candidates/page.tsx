import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { getReviewCandidateRepository } from "@/server/review-candidates/review-candidate-runtime";
import { ReviewBadge, ReviewEmptyState, ReviewMetric, ReviewPanel } from "../review-ui-components";
import { CANDIDATE_STATUS_LABELS, CATEGORY_LABELS, formatDuration, median } from "./review-candidate-ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fiches candidates | Revue ByFPV",
  robots: { index: false, follow: false },
};

function repositoryOr404() {
  try {
    return getReviewCandidateRepository();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) notFound();
    throw error;
  }
}

export default async function ReviewCandidatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const repository = repositoryOr404();
  const query = await searchParams;
  const batches = await repository.listBatches();
  const requested = typeof query.batch === "string" ? query.batch : null;
  const batch = batches.find((candidate) => candidate.batch === requested)?.batch ?? batches[0]?.batch ?? null;
  const candidates = batch ? await repository.listCandidates(batch) : [];
  const timings = candidates.flatMap((candidate) => (candidate.reviewSeconds === null ? [] : [candidate.reviewSeconds]));
  const total = timings.reduce((sum, value) => sum + value, 0);
  const nextPending = candidates.find((candidate) => candidate.status === "pending" || candidate.status === "in-review");

  return (
    <main className="px-4 py-8 sm:px-8 lg:py-10">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-7">
        <header className="max-w-4xl">
          <p className="text-sm font-bold uppercase tracking-[0.1em] text-[var(--byfpv-accent-text)]">Revue semi-automatique</p>
          <h1 className="mt-3 text-3xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-4xl">Fiches candidates</h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-[var(--byfpv-muted)]">
            Fiches pré-remplies par le pipeline de densification. Chaque valeur montre la citation de la page source ; vous
            la validez, la corrigez ou la marquez inconnue, champ par champ. Rien n’est publié depuis cette page.
          </p>
        </header>

        {batches.length > 1 ? (
          <nav aria-label="Lots" className="flex max-w-full gap-2 overflow-x-auto rounded-xl bg-[var(--byfpv-surface)] p-1.5">
            {batches.map((candidate) => (
              <Link
                key={candidate.batch}
                href={`/review/candidates?batch=${encodeURIComponent(candidate.batch)}`}
                aria-current={candidate.batch === batch ? "page" : undefined}
                className={`inline-flex min-h-10 shrink-0 items-center rounded-lg border px-4 py-2 text-sm font-semibold ${
                  candidate.batch === batch
                    ? "border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-text)]"
                    : "border-transparent text-[var(--byfpv-muted)] hover:text-[var(--byfpv-text)]"
                }`}
              >
                {candidate.batch} · {candidate.done}/{candidate.total}
                {candidate.unsourced ? ` · ${candidate.unsourced} sans source` : ""}
              </Link>
            ))}
          </nav>
        ) : null}

        {batch ? (
          <ReviewPanel>
            <dl className="grid gap-3 sm:grid-cols-4">
              <ReviewMetric label="Fiches du lot" value={candidates.length} emphasized />
              <ReviewMetric
                label="Revues terminées"
                value={candidates.filter((candidate) => candidate.status === "validated" || candidate.status === "rejected").length}
                emphasized
              />
              <ReviewMetric label="Temps moyen par fiche" value={formatDuration(timings.length ? Math.round(total / timings.length) : null)} emphasized />
              <ReviewMetric label="Temps médian" value={formatDuration(median(timings))} emphasized />
            </dl>
            {nextPending ? (
              <Link
                href={`/review/candidates/${nextPending.id}`}
                className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[var(--byfpv-accent)] px-5 py-2 text-sm font-bold text-[var(--byfpv-bg)] hover:brightness-110"
              >
                Ouvrir la prochaine fiche à revoir
              </Link>
            ) : null}
          </ReviewPanel>
        ) : null}

        {candidates.length === 0 ? (
          <ReviewEmptyState>Aucune fiche candidate. Importez un lot avec le script d’import du pipeline.</ReviewEmptyState>
        ) : (
          <ReviewPanel className="overflow-x-auto p-0 sm:p-0">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.08em] text-[var(--byfpv-muted)]">
                <tr>
                  <th className="px-5 py-3">Cible</th>
                  <th className="px-5 py-3">Catégorie</th>
                  <th className="px-5 py-3">Sources</th>
                  <th className="px-5 py-3">Champs prouvés</th>
                  <th className="px-5 py-3">Décidés</th>
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-5 py-3">Temps</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((candidate) => (
                  <tr key={candidate.id} className="border-t border-[var(--byfpv-border)]">
                    <td className="px-5 py-3 font-semibold text-[var(--byfpv-text)]">
                      <Link href={`/review/candidates/${candidate.id}`} className="underline-offset-4 hover:underline">
                        {candidate.targetLabel}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-[var(--byfpv-muted)]">{CATEGORY_LABELS[candidate.category]}</td>
                    <td className="px-5 py-3 text-[var(--byfpv-muted)]">{candidate.documentCount}</td>
                    <td className="px-5 py-3 text-[var(--byfpv-muted)]">
                      {candidate.provedCount}/{candidate.fieldCount}
                    </td>
                    <td className="px-5 py-3 text-[var(--byfpv-muted)]">
                      {candidate.decidedCount}/{candidate.fieldCount}
                    </td>
                    <td className="px-5 py-3">
                      <ReviewBadge
                        tone={
                          candidate.status === "validated"
                            ? "success"
                            : candidate.status === "rejected"
                              ? "danger"
                              : candidate.status === "in-review"
                                ? "accent"
                                : "neutral"
                        }
                      >
                        {CANDIDATE_STATUS_LABELS[candidate.status]}
                      </ReviewBadge>
                    </td>
                    <td className="px-5 py-3 text-[var(--byfpv-muted)]">{formatDuration(candidate.reviewSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ReviewPanel>
        )}
      </div>
    </main>
  );
}
