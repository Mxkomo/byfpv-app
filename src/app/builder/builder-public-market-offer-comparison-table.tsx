import Link from "next/link";
import type { BuilderPublicComponentMarketOffer } from "@/server/builder-public-market-offers";

function formatOfferPrice(
  offer: Pick<BuilderPublicComponentMarketOffer, "priceAmount" | "priceCurrency">,
) {
  if (offer.priceAmount === null || offer.priceCurrency === null) {
    return "Prix inconnu";
  }

  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: offer.priceCurrency,
  }).format(Number(offer.priceAmount));
}

function isOfferLinkable(offer: BuilderPublicComponentMarketOffer) {
  return offer.affiliateUrl !== null && offer.availability !== "out-of-stock";
}

/**
 * Comparison table for all offers on one market, cheapest first — hidden
 * when there's only one offer since there's nothing to compare against the
 * "best offer" callout already shown above it.
 */
export function BuilderPublicMarketOfferComparisonTable({
  offers,
}: {
  offers: readonly BuilderPublicComponentMarketOffer[];
}) {
  if (offers.length < 2) return null;

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
        Comparer les prix
      </h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">
        {offers.length} offres disponibles pour ce marché, triées par prix.
      </p>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-zinc-500">
              <th scope="col" className="py-2 pr-4 font-medium">
                Vendeur
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Prix
              </th>
              <th scope="col" className="py-2 font-medium">
                Lien
              </th>
            </tr>
          </thead>
          <tbody>
            {offers.map((offer) => (
              <tr
                key={offer.id}
                className="border-b border-zinc-100 last:border-0"
              >
                <td className="py-3 pr-4 font-semibold text-zinc-950">
                  {offer.provider}
                </td>
                <td className="py-3 pr-4 font-semibold text-zinc-950">
                  {formatOfferPrice(offer)}
                </td>
                <td className="py-3">
                  {isOfferLinkable(offer) ? (
                    <Link
                      href={`/out/offer/${encodeURIComponent(offer.id)}`}
                      target="_blank"
                      rel="sponsored noopener noreferrer"
                      className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-3 py-1.5 text-sm"
                    >
                      Voir l’offre
                    </Link>
                  ) : (
                    <span className="text-zinc-400">Indisponible</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
