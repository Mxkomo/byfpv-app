import { Link } from "../../../i18n/navigation";
import {
  createBuilderPublicMarketOfferPath,
  formatBuilderPublicMarketOfferProviderLabel,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";
import { formatComponentPrice } from "../../../features/builder/format-component-price";

function availabilityLabel(offer: BuilderPublicMarketOffer) {
  switch (offer.availability) {
    case "in-stock":
      return "Disponible";
    case "out-of-stock":
      return "Rupture de stock";
    case "unknown":
      return "Disponibilité inconnue";
  }
}

function formatUpdatedAt(updatedAt: string) {
  const date = new Date(updatedAt);
  return Number.isNaN(date.getTime())
    ? "Non renseignée"
    : new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "medium",
        timeZone: "Europe/Paris",
      }).format(date);
}

export function BuilderPublicMarketOfferCard({
  offer,
  compact = false,
}: {
  offer: BuilderPublicMarketOffer | null;
  compact?: boolean;
}) {
  if (!offer) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4">
        <p className="text-sm font-semibold text-[var(--byfpv-text)]">
          Aucune offre disponible pour ce marché.
        </p>
      </div>
    );
  }

  const offerPath = createBuilderPublicMarketOfferPath(offer);
  const priceLabel =
    offer.priceCents === null
      ? "Prix indisponible"
      : formatComponentPrice(offer.priceCents);
  const priceTitle =
    offer.scope === "listing"
      ? "Prix de l’annonce"
      : offer.scope === "variant"
        ? "Prix de la variante"
        : "Prix";

  return (
    <div className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <dl
          className={`grid min-w-0 gap-x-5 gap-y-2 text-sm ${
            compact ? "sm:grid-cols-2" : "sm:grid-cols-3"
          }`}
        >
          <div>
            <dt className="text-[var(--byfpv-muted)]">{priceTitle}</dt>
            <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
              {priceLabel}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--byfpv-muted)]">Livraison</dt>
            <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
              {offer.shippingPriceCents === null
                ? "Non renseignée"
                : formatComponentPrice(offer.shippingPriceCents)}
            </dd>
          </div>
          {!compact ? (
            <div>
              <dt className="text-[var(--byfpv-muted)]">Vendeur</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                {offer.sellerName ??
                  formatBuilderPublicMarketOfferProviderLabel(offer.provider)}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="text-[var(--byfpv-muted)]">Disponibilité</dt>
            <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
              {availabilityLabel(offer)}
            </dd>
          </div>
          {!compact ? (
            <div>
              <dt className="text-[var(--byfpv-muted)]">Mise à jour</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                {formatUpdatedAt(offer.updatedAt)}
              </dd>
            </div>
          ) : null}
        </dl>

        {offerPath ? (
          <Link
            href={offerPath}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="byfpv-accent-button inline-flex min-h-11 shrink-0 items-center justify-center px-4 py-2 text-sm"
          >
            Voir l’offre
          </Link>
        ) : (
          <p className="max-w-56 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]">
            Aucune offre disponible pour ce marché.
          </p>
        )}
      </div>
      {offer.scope === "listing" ? (
        <p className="mt-4 text-sm leading-6 text-[var(--byfpv-muted)]">
          Cette offre concerne l’annonce fournisseur globale. Son prix ne
          constitue pas un prix exact pour cette variante.
        </p>
      ) : null}
    </div>
  );
}
