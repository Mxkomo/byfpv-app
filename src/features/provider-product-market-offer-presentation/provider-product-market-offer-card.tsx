import Link from "next/link";

export type ProviderProductMarketOfferPresentation = Readonly<{
  marketLabel: string;
  formattedPrice: string;
  affiliateHref: string | null;
  affiliateDisplayValue: string | null;
  availabilityLabel: string;
  scope: "listing" | "variant" | null;
}>;

export function ProviderProductMarketOfferCard({
  offer,
}: Readonly<{
  offer: ProviderProductMarketOfferPresentation;
}>) {
  return (
    <section className="rounded-md border border-zinc-200 bg-white p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        Offre fournisseur
      </h2>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Marché actif</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {offer.marketLabel}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Disponibilité</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {offer.availabilityLabel}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">
            {offer.scope === "listing" ? "Prix de l’annonce" : "Prix"}
          </dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {offer.formattedPrice}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Portée</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {offer.scope === "listing"
              ? "Annonce fournisseur globale"
              : offer.scope === "variant"
                ? "Variante fournisseur"
                : "Non renseignée"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="font-medium text-zinc-500">URL affiliée</dt>
          <dd className="mt-1 break-all font-semibold text-zinc-950">
            {offer.affiliateDisplayValue ??
              "Lien affilié indisponible pour ce marché"}
          </dd>
        </div>
      </dl>
      {offer.scope === "listing" ? (
        <p className="mt-4 text-sm leading-6 text-zinc-600">
          Ce prix concerne l’annonce fournisseur globale et ne prouve pas le
          prix d’une variante technique précise.
        </p>
      ) : null}
      {offer.affiliateHref ? (
        <Link
          href={offer.affiliateHref}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
        >
          Ouvrir l&apos;offre
        </Link>
      ) : (
        <p className="mt-4 text-sm font-semibold text-zinc-600">
          Lien affilié indisponible pour ce marché
        </p>
      )}
    </section>
  );
}
