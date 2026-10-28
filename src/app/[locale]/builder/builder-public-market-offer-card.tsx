import { getLocale, getTranslations } from "next-intl/server";
import {
  createBuilderPublicMarketOfferPath,
  formatBuilderPublicMarketOfferProviderLabel,
  getBuilderPublicMarketOfferPurchase,
  isBuilderPublicMarketOfferIndicativeOnly,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";
import { formatComponentPrice } from "../../../features/builder/format-component-price";
import { ComparatorMethodLink } from "../../comparator-method-link";

function formatUpdatedAt(updatedAt: string, fallback: string, locale: string) {
  const date = new Date(updatedAt);
  return Number.isNaN(date.getTime())
    ? fallback
    : new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeZone: "Europe/Paris",
      }).format(date);
}

export async function BuilderPublicMarketOfferCard({
  offer,
  compact = false,
}: {
  offer: BuilderPublicMarketOffer | null;
  compact?: boolean;
}) {
  const locale = await getLocale();
  const t = await getTranslations("Builder.detail.offer");
  const tDetail = await getTranslations("Builder.detail");
  const tPack = await getTranslations("OfferPack");
  const tMethod = await getTranslations("ComparatorMethod");

  if (!offer) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4">
        <p className="text-sm font-semibold text-[var(--byfpv-text)]">
          {t("noOfferForMarket")}
        </p>
      </div>
    );
  }

  const offerPath = createBuilderPublicMarketOfferPath(offer);
  const priceLabel =
    offer.priceCents === null
      ? tDetail("priceUnavailable")
      : formatComponentPrice(offer.priceCents, locale);
  const priceTitle =
    offer.scope === "listing"
      ? t("priceListing")
      : offer.scope === "variant"
        ? t("priceVariant")
        : t("price");
  // Propellers and motors are bought by lots: say what the price buys.
  const purchase = getBuilderPublicMarketOfferPurchase(offer);
  const packNote =
    purchase?.kind === "packs"
      ? tPack("lotOf", { count: purchase.packUnitCount })
      : purchase?.kind === "unverified-pack"
        ? tPack("unverified")
        : null;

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
            {packNote ? (
              <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
                {packNote}
              </p>
            ) : null}
          </div>
          <div>
            <dt className="text-[var(--byfpv-muted)]">{t("shipping")}</dt>
            <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
              {offer.shippingPriceCents === null
                ? t("unknownValue")
                : formatComponentPrice(offer.shippingPriceCents, locale)}
            </dd>
          </div>
          {!compact ? (
            <div>
              <dt className="text-[var(--byfpv-muted)]">{t("seller")}</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                {offer.sellerName ??
                  formatBuilderPublicMarketOfferProviderLabel(offer.provider)}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="text-[var(--byfpv-muted)]">{t("availability")}</dt>
            <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
              {t(`availabilityStatus.${offer.availability}`)}
            </dd>
          </div>
          {!compact ? (
            <div>
              <dt className="text-[var(--byfpv-muted)]">
                {offer.observedAt ? t("observedAt") : t("updatedAt")}
              </dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                {formatUpdatedAt(
                  offer.observedAt ?? offer.updatedAt,
                  t("unknownValue"),
                  locale,
                )}
              </dd>
            </div>
          ) : null}
        </dl>

        {offerPath ? (
          // Native <a>, not next-intl's Link: /out/offer/[offerId] lives
          // outside [locale] and must never get an /en prefix (see
          // UNLOCALIZED_PATH_PREFIXES in proxy.ts).
          <a
            href={offerPath}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="byfpv-accent-button inline-flex min-h-11 shrink-0 items-center justify-center px-4 py-2 text-sm"
          >
            {t("viewOffer")}
          </a>
        ) : (
          <p className="max-w-56 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]">
            {isBuilderPublicMarketOfferIndicativeOnly(offer)
              ? t("indicativePriceNoLink")
              : t("noOfferForMarket")}
          </p>
        )}
      </div>
      {offer.scope === "listing" ? (
        <p className="mt-4 text-sm leading-6 text-[var(--byfpv-muted)]">
          {t("listingNotice")}
        </p>
      ) : null}
      <p className="mt-3">
        <ComparatorMethodLink label={tMethod("linkLabel")} />
      </p>
    </div>
  );
}
