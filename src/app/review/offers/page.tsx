import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getOfferMatches, getVariantOfferProposals } from "@/server/offer-matching/offer-matches-runtime";
import type { OfferMatchRow, PackOfferRow } from "@/server/offer-matching/postgres-offer-matches";
import type { VariantOfferProposalRow } from "@/server/offer-matching/postgres-variant-offer-proposals";
import { variantSourceUrl } from "@/server/aliexpress/aliexpress-sku";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { ReviewBadge, ReviewEmptyState, ReviewMetric, ReviewPanel } from "../review-ui-components";
import {
  acceptOfferMatchAction,
  acceptVariantOfferProposalAction,
  rejectOfferMatchAction,
  rejectVariantOfferProposalAction,
  setOfferPackUnitCountAction,
} from "./actions";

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

const SPEC_LABELS: Record<string, string> = { kv: "KV", mah: "capacité", cells: "cellules", c: "taux C", amps: "ampérage", power: "puissance" };

// Antenna matches carry connector / polarization / band; other categories
// carry the spec axes of the model (KV, mAh, S, C, A) and edition / lot flags
// (src/server/offer-matching/catalog-offer-matching.ts).
function Details({ match }: { match: OfferMatchRow }) {
  const details = match.score_details as {
    brand?: boolean | string;
    familyCoverage?: number;
    missingFamilyWords?: string[];
    connector?: string;
    polarization?: string;
    band?: string;
    specs?: Record<string, string>;
    otherGeneration?: string[];
    otherEdition?: string[];
    quantity?: number;
    accessory?: string[];
    otherPart?: string;
    priceCheck?: string;
    via?: string;
    otherModel?: string[];
    shop?: { name: string; id?: string; brandStore?: boolean };
    listingCheck?: string;
  };
  const items = [
    `mots de famille : ${Math.round((details.familyCoverage ?? 0) * 100)} %${details.missingFamilyWords?.length ? ` (manque ${details.missingFamilyWords.join(", ")})` : ""}`,
    details.brand === "générique" ? "pièce générique : marque non vérifiable" : null,
    details.connector ? `connecteur : ${details.connector}` : null,
    details.polarization ? `polarisation : ${details.polarization}` : null,
    details.band ? `bande : ${details.band}` : null,
    ...Object.entries(details.specs ?? {}).map(([key, value]) => `${SPEC_LABELS[key] ?? key} : ${value}`),
    details.otherGeneration?.length ? `autre génération : ${details.otherGeneration.join(", ")}` : null,
    details.otherEdition?.length ? `autre version : ${details.otherEdition.join(", ")}` : null,
    details.quantity ? `lot de ${details.quantity} : le prix est celui du lot` : null,
    details.accessory?.length ? `mot d’accessoire : ${details.accessory.join(", ")}` : null,
    details.otherPart ? `autre pièce dans l’annonce : ${details.otherPart}` : null,
    details.priceCheck ? `prix à vérifier : ${details.priceCheck}` : null,
    details.via === "hot" ? "trouvée par hot products (Advanced API), pas par la recherche" : null,
    details.otherModel?.length ? `autre modèle dans l’annonce : ${details.otherModel.join(", ")}` : null,
    details.shop ? `boutique : ${details.shop.name}${details.shop.brandStore ? " (boutique de la marque)" : ""}` : null,
    details.listingCheck ? `vendeur à vérifier : ${details.listingCheck}` : null,
  ].filter((item): item is string => item !== null);
  return (
    <ul className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--byfpv-muted)]">
      {items.map((item, index) => (
        <li key={item}>
          {index > 0 ? "· " : ""}
          {item}
        </li>
      ))}
    </ul>
  );
}

export default async function ReviewOffersPage() {
  const matches = matchesOr404();
  const variantProposals = getVariantOfferProposals();
  const [pending, counts, packOffers, pendingVariants, variantCounts] = await Promise.all([
    matches.listToValidate(),
    matches.counts(),
    matches.listPackOffers(),
    variantProposals.listPending(),
    variantProposals.counts(),
  ]);
  const count = (decision: string, status: string) => counts.find((row) => row.decision === decision && row.status === status)?.count ?? 0;
  const byComponent = new Map<string, OfferMatchRow[]>();
  for (const match of pending) {
    const target = match.public_component_id ?? match.public_bundle_id!;
    byComponent.set(target, [...(byComponent.get(target) ?? []), match]);
  }

  return (
    <main className="px-4 py-8 sm:px-8 lg:py-10">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <header className="max-w-4xl">
          <p className="text-sm font-bold uppercase tracking-[0.1em] text-[var(--byfpv-accent-text)]">Rattachement des offres</p>
          <h1 className="mt-3 text-3xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-4xl">Offres à valider</h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-[var(--byfpv-muted)]">
            Annonces AliExpress trouvées par l’API affiliée pour les composants et stacks du catalogue, dont le rapprochement est incertain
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

        <VariantProposalsSection proposals={pendingVariants} counts={variantCounts} />

        {pending.length === 0 ? (
          <ReviewEmptyState>Aucune offre à valider : tous les rapprochements incertains ont été traités.</ReviewEmptyState>
        ) : (
          [...byComponent.values()].map((componentMatches) => (
            <ReviewPanel key={componentMatches[0]!.public_component_id ?? componentMatches[0]!.public_bundle_id} as="section">
              <h2 className="text-xl font-bold text-[var(--byfpv-text)]">
                <Link href={`/builder/components/${componentMatches[0]!.component_category}/${componentMatches[0]!.component_slug}`} className="hover:underline" target="_blank">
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

        <PackOffersSection offers={packOffers} />
      </div>
    </main>
  );
}

const SOURCE_LABELS: Record<VariantOfferProposalRow["source"], string> = {
  "sold-in-listing": "annonce retirée qui vend la fiche",
  replacement: "autre annonce de la fiche",
};

// Variant-level offers (SKU API): one variant of a listing for an item whose
// listing-level offer showed another variant's price. Validating makes the
// item's offer on that listing a variant offer, priced from that variant only.
function VariantProposalsSection({ proposals, counts }: { proposals: VariantOfferProposalRow[]; counts: Array<{ status: string; count: number }> }) {
  const count = (status: string) => counts.find((row) => row.status === status)?.count ?? 0;
  const byTarget = new Map<string, VariantOfferProposalRow[]>();
  for (const proposal of proposals) {
    const target = proposal.public_component_id ?? proposal.public_bundle_id!;
    byTarget.set(target, [...(byTarget.get(target) ?? []), proposal]);
  }
  return (
    <ReviewPanel as="section">
      <h2 id="variant-proposals" className="scroll-mt-6 text-xl font-bold text-[var(--byfpv-text)]">
        Offres de variante à valider
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--byfpv-muted)]">
        Une variante précise d’une annonce (API SKU), pour une fiche dont l’offre affichait le prix d’une autre variante. Validée,
        l’offre de la fiche sur cette annonce passe au niveau de la variante : son prix et son lien sont ceux de cette variante, et le
        rafraîchissement quotidien ne lit plus que la variante. {count("pending")} à valider · {count("accepted")} validée(s) ·{" "}
        {count("rejected")} rejetée(s).
      </p>
      {proposals.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--byfpv-muted)]">Aucune offre de variante à valider.</p>
      ) : (
        <div className="mt-4 grid gap-5">
          {[...byTarget.values()].map((items) => (
            <div key={items[0]!.id} className="grid gap-3">
              <h3 className="font-bold text-[var(--byfpv-text)]">
                <Link href={`/builder/components/${items[0]!.target_category}/${items[0]!.target_slug}`} className="hover:underline" target="_blank">
                  {items[0]!.target_name}
                </Link>
              </h3>
              {items.map((proposal) => (
                <article key={proposal.id} id={`variant-${proposal.id}`} className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      {proposal.variant_image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={proposal.variant_image_url} alt="" className="size-16 shrink-0 rounded-lg object-cover" />
                      ) : null}
                      <div className="min-w-0">
                        <p className="text-lg font-bold text-[var(--byfpv-text)]">« {proposal.variant_label} »</p>
                        <a
                          href={variantSourceUrl(proposal.external_product_id, proposal.sku_id)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-semibold text-[var(--byfpv-muted)] hover:underline"
                        >
                          {proposal.listing_title ?? `Annonce ${proposal.external_product_id}`}
                        </a>
                        <p className="mt-1 text-xs text-[var(--byfpv-muted)]">
                          annonce {proposal.external_product_id} · variante {proposal.sku_id} · {SOURCE_LABELS[proposal.source]}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {proposal.reason.includes("À VÉRIFIER") ? <ReviewBadge tone="warning">à vérifier</ReviewBadge> : null}
                      {proposal.pack_unit_count ? <ReviewBadge tone="neutral">lot de {proposal.pack_unit_count}</ReviewBadge> : null}
                      <span className="font-bold text-[var(--byfpv-text)]">
                        {proposal.price_amount ? `${proposal.price_amount} ${proposal.price_currency}` : "prix inconnu"}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-[var(--byfpv-muted)]">{proposal.reason}</p>
                  <p className="mt-1 text-xs text-[var(--byfpv-muted)]">
                    {proposal.current_offer_scope
                      ? `Offre actuelle de la fiche sur cette annonce : ${proposal.current_offer_scope === "variant" ? "variante" : "annonce"}, ${proposal.current_offer_price ?? "—"} €${proposal.current_pack_unit_count ? `, lot de ${proposal.current_pack_unit_count} (conservé)` : ""}.`
                      : "La fiche n’a pas d’offre sur cette annonce : validée, l’offre de variante est créée."}
                    {proposal.affiliate_url ? "" : " Aucun lien affilié généré : le rafraîchissement le créera."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <form action={acceptVariantOfferProposalAction}>
                      <input type="hidden" name="proposalId" value={proposal.id} />
                      <button type="submit" className={PRIMARY}>
                        Valider cette variante
                      </button>
                    </form>
                    <form action={rejectVariantOfferProposalAction}>
                      <input type="hidden" name="proposalId" value={proposal.id} />
                      <button type="submit" className={SECONDARY}>
                        Rejeter
                      </button>
                    </form>
                  </div>
                </article>
              ))}
            </div>
          ))}
        </div>
      )}
    </ReviewPanel>
  );
}

// Propeller and motor offers: the Builder needs 4 parts, so it must know how
// many the listing's price buys. Unknown lots come first; until set, the
// Builder shows the lot's price without adding it to a total.
function PackOffersSection({ offers }: { offers: PackOfferRow[] }) {
  const unknown = offers.filter((offer) => offer.pack_unit_count === null).length;
  return (
    <ReviewPanel as="section">
      <h2 className="text-xl font-bold text-[var(--byfpv-text)]">Contenu des lots (hélices, moteurs)</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--byfpv-muted)]">
        Nombre de pièces vendues au prix de l’annonce (« 2 paires » = 4 hélices). Lu sur l’annonce, jamais deviné : laissé vide,
        le Builder affiche le prix du lot sans l’ajouter au total. {unknown} offre(s) sur {offers.length} sans contenu de lot.
      </p>
      <div className="mt-4 grid gap-3">
        {offers.map((offer) => (
          <article key={offer.id} id={`pack-${offer.id}`} className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
                  <Link href={`/builder/components/${offer.component_category}/${offer.component_slug}`} className="hover:underline" target="_blank">
                    {offer.component_name}
                  </Link>
                </p>
                <a href={offer.product_url ?? "#"} target="_blank" rel="noreferrer" className="font-semibold text-[var(--byfpv-text)] hover:underline">
                  {offer.title ?? `Annonce ${offer.external_product_id} (titre inconnu)`}
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ReviewBadge tone={offer.pack_unit_count === null ? "warning" : "success"}>
                  {offer.pack_unit_count === null ? "lot inconnu" : `lot de ${offer.pack_unit_count}`}
                </ReviewBadge>
                <span className="font-bold text-[var(--byfpv-text)]">
                  {offer.price_amount ? `${offer.price_amount} ${offer.price_currency}` : "prix inconnu"}
                </span>
              </div>
            </div>
            <form action={setOfferPackUnitCountAction} className="mt-3 flex flex-wrap items-center gap-2">
              <input type="hidden" name="offerId" value={offer.id} />
              <label className="text-sm text-[var(--byfpv-muted)]" htmlFor={`pack-count-${offer.id}`}>
                Pièces dans le lot
              </label>
              <input
                id={`pack-count-${offer.id}`}
                name="packUnitCount"
                type="number"
                min={1}
                max={1000}
                step={1}
                defaultValue={offer.pack_unit_count ?? ""}
                className="min-h-10 w-24 rounded-lg border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-2 text-[var(--byfpv-text)]"
              />
              <button type="submit" className={SECONDARY}>
                Enregistrer
              </button>
            </form>
          </article>
        ))}
      </div>
    </ReviewPanel>
  );
}
