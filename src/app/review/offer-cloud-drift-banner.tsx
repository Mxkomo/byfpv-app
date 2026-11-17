import type { ReactNode } from "react";
import {
  OFFER_CLOUD_DRIFT_GRACE_DAYS,
  OFFER_CLOUD_DRIFT_PROBLEM_LABELS,
} from "@/server/offer-matching/offer-cloud-drift";
import type { OfferCloudDriftStatus } from "@/server/offer-matching/offer-cloud-drift-check";

// Above every /review page, without closing the tools (unlike a schema behind
// the migrations): offers accepted here that the cloud still lacks more than
// OFFER_CLOUD_DRIFT_GRACE_DAYS days later — the export is a manual step.
export function OfferCloudDriftBanner({ status }: { status: OfferCloudDriftStatus | null }) {
  if (!status) return null;
  if (!status.ok) {
    return (
      <Banner>
        <p className="text-sm leading-6">
          Contrôle local ↔ cloud des offres impossible ({status.error}). Le relancer en terminal :{" "}
          <code>npm run offers:cloud-drift</code>.
        </p>
      </Banner>
    );
  }
  const { drift } = status.report;
  if (drift.length === 0) return null;
  return (
    <Banner>
      <p className="text-sm font-semibold leading-6">
        {drift.length} offre{drift.length > 1 ? "s" : ""} acceptée{drift.length > 1 ? "s" : ""} en local
        {drift.length > 1 ? " manquent" : " manque"} au cloud depuis plus de {OFFER_CLOUD_DRIFT_GRACE_DAYS} jours.
      </p>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer">Voir la liste</summary>
        <ul className="mt-2 list-disc space-y-1 pl-6">
          {drift.map((offer) => (
            <li key={`${offer.kind} ${offer.slug} ${offer.externalProductId} ${offer.countryCode}`}>
              <span className="font-mono">{offer.since.toISOString().slice(0, 10)}</span> · {offer.kind === "bundle" ? "stack" : "composant"}{" "}
              <span className="font-mono">{offer.slug}</span> sur <span className="font-mono">{offer.externalProductId}</span> (
              {offer.offerScope === "variant" ? "variante" : "annonce"}
              {offer.acceptedAt ? "" : ", aucune acceptation enregistrée"}) : {OFFER_CLOUD_DRIFT_PROBLEM_LABELS[offer.problem]}
            </li>
          ))}
        </ul>
        <p className="mt-2 leading-6">
          Exporter (<code>scripts/export-variant-offers-cloud-sql.ts</code>, <code>scripts/export-catalog-cloud-sql.ts</code>) ou
          retirer l’offre en local. Détail en terminal : <code>npm run offers:cloud-drift</code>.
        </p>
      </details>
    </Banner>
  );
}

function Banner({ children }: { children: ReactNode }) {
  return (
    <div className="px-4 pt-4 sm:px-8">
      <section
        role="status"
        data-testid="offer-cloud-drift-banner"
        className="mx-auto max-w-[1200px] rounded-2xl border border-[color:var(--byfpv-accent)]/40 bg-[color:var(--byfpv-accent)]/10 p-4 text-[var(--byfpv-text)]"
      >
        {children}
      </section>
    </div>
  );
}
