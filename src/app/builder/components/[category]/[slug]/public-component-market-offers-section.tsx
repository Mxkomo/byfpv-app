import Link from "next/link";
import {
  getMarketCurrencyCode,
  type MarketCurrencyCode,
} from "../../../../../lib/market/market-currency";
import {
  getSupportedMarketLabel,
  type MarketCountryCode,
} from "../../../../../lib/market/market-context";
import {
  loadPublicComponentMarketOffers,
  PublicComponentMarketOffersError,
  type PublicComponentMarketOffer,
  type PublicComponentMarketOffersRepository,
  type PublicComponentMarketOffersResult,
} from "../../../../../server/public-component-market-offers";
import {
  loadPublicComponentBundleMarketOffers,
  type PublicComponentBundleMarketOffersRepository,
} from "../../../../../server/public-component-bundle-market-offers";

export type PublicComponentMarketOfferViewModel = {
  providerLabel: string;
  availabilityStatus: "available" | "unknown" | "unavailable";
  availabilityLabel: string;
  priceLabel: string;
  href: string | null;
  canOpenOffer: boolean;
  ctaLabel: string | null;
  priceScopeLabel: string;
  isListingLevel: boolean;
};

export type PublicComponentMarketOffersViewModel = {
  market: {
    code: MarketCountryCode;
    label: string;
    currency: MarketCurrencyCode;
  };
  state: "loaded" | "empty" | "unavailable";
  offerCount: number;
  offers: PublicComponentMarketOfferViewModel[];
};

function getProviderLabel(provider: string) {
  return provider === "aliexpress" ? "AliExpress" : provider;
}

function getAvailabilityLabel(
  availabilityStatus: PublicComponentMarketOffer["availabilityStatus"],
) {
  switch (availabilityStatus) {
    case "available":
      return "Disponible";
    case "unknown":
      return "Disponibilité inconnue";
    case "unavailable":
      return "Indisponible";
  }
}

function getOfferCtaLabel({
  availabilityStatus,
  href,
}: {
  availabilityStatus: PublicComponentMarketOffer["availabilityStatus"];
  href: string | null;
}) {
  if (!href || availabilityStatus === "unavailable") {
    return null;
  }

  return availabilityStatus === "available"
    ? "Voir l’offre"
    : "Consulter l’offre";
}

export function formatPublicComponentMarketOfferPrice(
  price: PublicComponentMarketOffer["price"],
) {
  return price ? `${price.amount} ${price.currency}` : "Prix indisponible";
}

function createMarketViewModel(market: MarketCountryCode) {
  return {
    code: market,
    label: getSupportedMarketLabel(market),
    currency: getMarketCurrencyCode(market),
  };
}

export function createPublicComponentMarketOffersViewModel(
  result: PublicComponentMarketOffersResult,
): PublicComponentMarketOffersViewModel {
  const offers = result.offers.map((offer) => {
    const ctaLabel = getOfferCtaLabel({
      availabilityStatus: offer.availabilityStatus,
      href: offer.offerUrl,
    });

    return {
      providerLabel: getProviderLabel(offer.provider),
      availabilityStatus: offer.availabilityStatus,
      availabilityLabel: getAvailabilityLabel(offer.availabilityStatus),
      priceLabel: formatPublicComponentMarketOfferPrice(offer.price),
      href: offer.offerUrl,
      canOpenOffer: ctaLabel !== null,
      ctaLabel,
      priceScopeLabel:
        offer.scope === "listing" ? "Prix de l’annonce" : "Prix de la variante",
      isListingLevel: offer.scope === "listing",
    };
  });

  return {
    market: createMarketViewModel(result.market),
    state: offers.length > 0 ? "loaded" : "empty",
    offerCount: offers.length,
    offers,
  };
}

export function createUnavailablePublicComponentMarketOffersViewModel(
  market: MarketCountryCode,
): PublicComponentMarketOffersViewModel {
  return {
    market: createMarketViewModel(market),
    state: "unavailable",
    offerCount: 0,
    offers: [],
  };
}

export function isUnavailablePublicComponentMarketOffersError(
  error: unknown,
) {
  return (
    error instanceof PublicComponentMarketOffersError &&
    (error.code === "invalid-database-data" ||
      error.code === "repository-error")
  );
}

export async function loadPublicComponentMarketOffersSectionViewModel({
  enabled,
  repository,
  publicComponentId,
  market,
}: {
  enabled: boolean;
  repository: PublicComponentMarketOffersRepository;
  publicComponentId: string;
  market: MarketCountryCode;
}): Promise<PublicComponentMarketOffersViewModel | null> {
  if (!enabled) {
    return null;
  }

  try {
    const result = await loadPublicComponentMarketOffers({
      repository,
      input: {
        publicComponentId,
        market,
      },
    });

    return createPublicComponentMarketOffersViewModel(result);
  } catch (error) {
    if (
      error instanceof PublicComponentMarketOffersError &&
      error.code === "public-component-not-found"
    ) {
      throw error;
    }

    if (isUnavailablePublicComponentMarketOffersError(error)) {
      return createUnavailablePublicComponentMarketOffersViewModel(market);
    }

    throw error;
  }
}

export async function loadPublicComponentBundleMarketOffersSectionViewModel({
  repository,
  publicBundleId,
  market,
}: {
  repository: PublicComponentBundleMarketOffersRepository;
  publicBundleId: string;
  market: MarketCountryCode;
}): Promise<PublicComponentMarketOffersViewModel> {
  const result = await loadPublicComponentBundleMarketOffers({
    repository,
    publicBundleId,
    market,
  });
  const offers = result.offers.map((offer) => {
    const ctaLabel = getOfferCtaLabel({
      availabilityStatus: offer.availabilityStatus,
      href: offer.offerUrl,
    });

    return {
      providerLabel: getProviderLabel(offer.provider),
      availabilityStatus: offer.availabilityStatus,
      availabilityLabel: getAvailabilityLabel(offer.availabilityStatus),
      priceLabel: formatPublicComponentMarketOfferPrice(offer.price),
      href: offer.offerUrl,
      canOpenOffer: ctaLabel !== null,
      ctaLabel,
      priceScopeLabel:
        offer.scope === "listing"
          ? "Prix de l’annonce"
          : offer.scope === "variant"
            ? "Prix de la variante"
            : "Prix du bundle",
      isListingLevel: offer.scope === "listing",
    };
  });

  return {
    market: createMarketViewModel(result.market),
    state: offers.length > 0 ? "loaded" : "empty",
    offerCount: offers.length,
    offers,
  };
}

function PublicComponentMarketOfferCard({
  offer,
}: {
  offer: PublicComponentMarketOfferViewModel;
}) {
  return (
    <li className="rounded-md border border-zinc-200 bg-white p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-zinc-950">
            {offer.providerLabel}
          </p>
          <p className="mt-1 text-sm text-zinc-600">
            Disponibilité : {offer.availabilityLabel}
          </p>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {offer.priceScopeLabel}
          </p>
          <p className="mt-1 break-words text-lg font-bold tracking-normal text-zinc-950">
            {offer.priceLabel}
          </p>
          {offer.isListingLevel ? (
            <p className="mt-2 text-sm leading-6 text-zinc-600">
              Offre de l’annonce fournisseur globale : ce montant ne prouve
              pas le prix exact de cette variante.
            </p>
          ) : null}
        </div>

        {offer.canOpenOffer && offer.href && offer.ctaLabel ? (
          <Link
            href={offer.href}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center rounded-md bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            aria-label={`${offer.ctaLabel} chez ${offer.providerLabel}`}
          >
            {offer.ctaLabel}
          </Link>
        ) : (
          <p className="text-sm font-medium text-zinc-500">
            Lien affilié indisponible pour ce marché
          </p>
        )}
      </div>
    </li>
  );
}

export function PublicComponentMarketOffersSection({
  viewModel,
}: {
  viewModel: PublicComponentMarketOffersViewModel;
}) {
  const titleId = "public-component-market-offers-title";

  return (
    <section
      aria-labelledby={titleId}
      className="rounded-md border border-zinc-200 bg-zinc-50 p-5"
    >
      <div className="max-w-3xl">
        <h2
          id={titleId}
          className="text-2xl font-bold tracking-normal text-zinc-950"
        >
          Offres pour ce marché
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          Offres disponibles pour {viewModel.market.label}. Les prix et
          disponibilités proviennent des offres courantes enregistrées pour le
          marché sélectionné.
        </p>
        <p className="mt-1 text-sm font-medium text-zinc-700">
          Devise attendue : {viewModel.market.currency}
        </p>
      </div>

      {viewModel.state === "loaded" ? (
        <ul className="mt-5 grid gap-3">
          {viewModel.offers.map((offer, index) => (
            <PublicComponentMarketOfferCard
              // L'ordre vient du backend ; l'index évite d'exposer un id fournisseur.
              key={`${offer.providerLabel}-${index}`}
              offer={offer}
            />
          ))}
        </ul>
      ) : viewModel.state === "empty" ? (
        <div className="mt-5 rounded-md border border-dashed border-zinc-300 bg-white p-4">
          <p className="font-semibold text-zinc-950">
            Aucune offre disponible pour ce marché.
          </p>
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            Prix indisponible
          </p>
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            Lien affilié indisponible pour ce marché
          </p>
        </div>
      ) : (
        <div
          role="status"
          className="mt-5 rounded-md border border-dashed border-zinc-300 bg-white p-4"
        >
          <p className="font-semibold text-zinc-950">
            Les offres sont temporairement indisponibles.
          </p>
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            Prix indisponible
          </p>
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            Lien affilié indisponible pour ce marché
          </p>
        </div>
      )}
    </section>
  );
}
