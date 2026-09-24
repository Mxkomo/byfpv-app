import { useTranslations } from "next-intl";
import { Link } from "../../../i18n/navigation";
import type { CatalogFcEscStack, CatalogFcEscStackMembers } from "@/features/catalog/get-fc-esc-stacks";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";

function formatPrice(priceCents: number) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(priceCents / 100);
}

export function getActiveFcEscStacks(
  stacks: readonly (CatalogFcEscStack | CatalogFcEscStackMembers)[],
) {
  return stacks.filter(
    (stack) => "catalogStatus" in stack
      ? stack.catalogStatus === "active"
      : stack.flightController.bundleMembership?.catalogStatus === "active",
  );
}

export function FcEscStackCatalogCard({
  stack,
  marketOffers = {},
}: {
  stack: CatalogFcEscStack | CatalogFcEscStackMembers;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = useTranslations("Common");
  const tCard = useTranslations("CatalogComponentCard");
  const tCategories = useTranslations("Builder.categories");
  const tDashboard = useTranslations("Builder.dashboard.summary");
  const tFilters = useTranslations("Builder.filters");
  const native = "catalogStatus" in stack;
  const member = native ? null : stack.flightController;
  const brand = native ? stack.brand : member!.brand;
  const model = native ? stack.model : member!.model;
  const slug = native ? stack.slug : member!.slug;
  const imageUrl = native ? stack.imageUrl : member!.imageUrl;
  const totalWeightGrams = native ? stack.totalWeightGrams : member!.bundleMembership?.totalWeightGrams;
  const bundleId = native ? stack.id : member!.bundleMembership?.bundleId;
  const offer = bundleId
    ? marketOffers[createBuilderPublicMarketOfferTargetKey("bundle", bundleId)] ?? null
    : null;
  const offerPriceCents = getBestKnownBuilderPublicMarketOfferPriceCents(offer);
  const fallbackPriceCents = native ? stack.priceCents : member!.priceCents;
  const priceCents = offerPriceCents ?? fallbackPriceCents;
  const isListingPrice = offerPriceCents !== null && offer?.scope === "listing";

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4">
      <div className="flex gap-3">
        <div
          className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--byfpv-bg)] bg-cover bg-center"
          role={imageUrl ? "img" : undefined}
          aria-label={imageUrl ? t("componentImageAlt", { brand, model }) : undefined}
          style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : {}}
        >
          {imageUrl ? (
            <span className="sr-only">{t("componentImageAlt", { brand, model })}</span>
          ) : (
            <span className="flex h-full items-center justify-center px-1 text-center text-[10px] font-medium leading-tight text-[var(--byfpv-muted)]">
              {tCard("imageComingSoon")}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
            {tCategories("fc-esc-stack")}
          </p>
          <h3 className="mt-0.5 line-clamp-2 text-base font-bold text-[var(--byfpv-text)]">
            {brand} {model}
          </h3>
          <div className="mt-2 flex items-baseline gap-2">
            {priceCents === null ? (
              <span className="text-lg font-bold text-[var(--byfpv-muted)]">—</span>
            ) : (
              <span className="text-lg font-bold text-[var(--byfpv-accent-text)]">
                {formatPrice(priceCents)}
              </span>
            )}
          </div>
          {isListingPrice ? (
            <p className="text-xs text-[var(--byfpv-muted)]">{tCard("listingPrice")}</p>
          ) : null}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[var(--byfpv-border)] pt-3 text-xs">
        <div className="min-w-0">
          <dt className="text-[var(--byfpv-muted)]">{tDashboard("totalWeight")}</dt>
          <dd className="truncate font-semibold text-[var(--byfpv-text)]">
            {totalWeightGrams ?? tFilters("unknownValue")}
            {totalWeightGrams === undefined ? "" : " g"}
          </dd>
        </div>
      </dl>

      <Link
        href={`/builder/components/fc-esc-stack/${slug}`}
        className="flex min-h-10 w-full items-center justify-center rounded-lg border border-[var(--byfpv-border)] px-3 text-sm font-semibold text-[var(--byfpv-muted)] outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
      >
        {tCard("viewDetails")}
      </Link>
    </article>
  );
}
