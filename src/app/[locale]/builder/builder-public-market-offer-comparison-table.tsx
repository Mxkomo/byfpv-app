import { getLocale, getTranslations } from "next-intl/server";
import { formatCurrencyAmount } from "../../../features/builder/format-component-price";
import {
  formatBuilderPublicMarketOfferProviderLabel,
  getBuilderPublicMarketOfferPurchase,
} from "../../../features/builder/builder-public-market-offer";
import type { BuilderPublicComponentMarketOffer } from "@/server/builder-public-market-offers";
import { ComparatorMethodLink } from "../../comparator-method-link";

function formatOfferPrice(
  offer: Pick<BuilderPublicComponentMarketOffer, "priceAmount" | "priceCurrency">,
  unknownPriceLabel: string,
  locale: string,
) {
  if (offer.priceAmount === null || offer.priceCurrency === null) {
    return unknownPriceLabel;
  }

  return formatCurrencyAmount(
    Number(offer.priceAmount),
    offer.priceCurrency,
    locale,
  );
}

// Propeller and motor lots: what the listed price buys.
function PackNote({
  offer,
  tPack,
}: {
  offer: BuilderPublicComponentMarketOffer;
  tPack: Awaited<ReturnType<typeof getTranslations<"OfferPack">>>;
}) {
  const purchase = getBuilderPublicMarketOfferPurchase({
    priceCents: offer.priceAmount === null ? null : 0,
    packUnitCount: offer.packUnitCount,
    requiredUnitCount: offer.requiredUnitCount,
  });
  if (purchase?.kind === "packs") {
    return (
      <span className="block text-xs font-normal text-[var(--byfpv-muted)]">
        {tPack("lotOf", { count: purchase.packUnitCount })}
      </span>
    );
  }
  if (purchase?.kind === "unverified-pack") {
    return (
      <span className="block text-xs font-normal text-[var(--byfpv-muted)]">
        {tPack("unverifiedShort")}
      </span>
    );
  }
  return null;
}

function isOfferLinkable(offer: BuilderPublicComponentMarketOffer) {
  return offer.affiliateUrl !== null && offer.availability !== "out-of-stock";
}

/**
 * Comparison table for all offers on one market, cheapest first — hidden
 * when there's only one offer since there's nothing to compare against the
 * "best offer" callout already shown above it.
 */
export async function BuilderPublicMarketOfferComparisonTable({
  offers,
}: {
  offers: readonly BuilderPublicComponentMarketOffer[];
}) {
  if (offers.length < 2) return null;

  const t = await getTranslations("Builder.detail.compareOffers");
  const tPack = await getTranslations("OfferPack");
  const tMethod = await getTranslations("ComparatorMethod");
  const locale = await getLocale();

  return (
    <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5">
      <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
        {t("title")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
        {t("subtitle", { count: offers.length })}{" "}
        <ComparatorMethodLink label={tMethod("linkLabel")} />
      </p>
      <div className="mt-5 overflow-x-auto rounded-lg border border-[var(--byfpv-border)]">
        <table className="w-full min-w-[420px] text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] text-[var(--byfpv-muted)]">
              <th scope="col" className="py-2 pr-4 pl-4 font-medium">
                {t("seller")}
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                {t("price")}
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                {t("link")}
              </th>
            </tr>
          </thead>
          <tbody>
            {offers.map((offer, index) => (
              <tr
                key={offer.id}
                className={`border-b border-[var(--byfpv-border)] last:border-0 ${
                  index % 2 === 1 ? "bg-[var(--byfpv-surface)]" : ""
                }`}
              >
                <td className="py-3 pr-4 pl-4 font-semibold text-[var(--byfpv-text)]">
                  {formatBuilderPublicMarketOfferProviderLabel(offer.provider)}
                </td>
                <td className="py-3 pr-4 font-semibold text-[var(--byfpv-text)]">
                  {formatOfferPrice(offer, t("unknownPrice"), locale)}
                  <PackNote offer={offer} tPack={tPack} />
                </td>
                <td className="py-3 pr-4">
                  {isOfferLinkable(offer) ? (
                    // Native <a>, not next-intl's Link: /out/offer/[offerId]
                    // lives outside [locale] and must never get an /en
                    // prefix (see UNLOCALIZED_PATH_PREFIXES in proxy.ts).
                    <a
                      href={`/out/offer/${encodeURIComponent(offer.id)}`}
                      target="_blank"
                      rel="sponsored noopener noreferrer"
                      className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-3 py-1.5 text-sm"
                    >
                      {t("viewOffer")}
                    </a>
                  ) : (
                    // An out-of-stock offer is unavailable; an available
                    // one without an affiliate URL simply has no merchant
                    // link (its price is still a valid indication).
                    <span className="text-[var(--byfpv-muted)]">
                      {offer.availability === "out-of-stock"
                        ? t("unavailable")
                        : t("noMerchantLink")}
                    </span>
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
