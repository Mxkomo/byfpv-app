"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatNullableComponentPrice } from "../../../../features/builder/format-component-price";
import {
  getBestKnownBuilderPublicMarketOfferPriceCents,
  getBuilderPublicMarketOfferPurchase,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";

/** Prix affiché d'une fiche : la meilleure offre connue, sinon le prix du
 * catalogue. */
export function getSelectionPriceCents(offer: BuilderPublicMarketOffer | null, fallbackPriceCents: number | null) {
  return getBestKnownBuilderPublicMarketOfferPriceCents(offer) ?? fallbackPriceCents;
}

/** Prix d'une carte de sélection, avec la mention « Prix de l'annonce » et
 * le lot (paire, lot de 4…) quand l'offre en est un. */
export function SelectionPrice({
  offer,
  fallbackPriceCents,
}: {
  offer: BuilderPublicMarketOffer | null;
  fallbackPriceCents: number | null;
}) {
  const tCard = useTranslations("CatalogComponentCard");
  const tSpec = useTranslations("SpecValue");
  const tPack = useTranslations("OfferPack");
  const locale = useLocale();
  const offerPriceCents = getBestKnownBuilderPublicMarketOfferPriceCents(offer);
  const isListingPrice = offerPriceCents !== null && offer?.scope === "listing";
  const purchase = getBuilderPublicMarketOfferPurchase(
    offer && offerPriceCents !== null ? { ...offer, priceCents: offerPriceCents } : null,
  );

  return (
    <div>
      <span className="text-lg font-bold text-[var(--byfpv-accent-text)]">
        {formatNullableComponentPrice(offerPriceCents ?? fallbackPriceCents, tSpec("unknownPrice"), locale)}
      </span>
      {isListingPrice ? <p className="text-xs text-[var(--byfpv-muted)]">{tCard("listingPrice")}</p> : null}
      {purchase?.kind === "packs" ? (
        <p className="text-xs text-[var(--byfpv-muted)]">{tPack("lotOf", { count: purchase.packUnitCount })}</p>
      ) : purchase?.kind === "unverified-pack" ? (
        <p className="text-xs text-[var(--byfpv-muted)]">{tPack("unverifiedShort")}</p>
      ) : null}
    </div>
  );
}
