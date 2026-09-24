import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../../../../i18n/navigation";
import { getLocalizedPathname } from "../../../../../../i18n/pathnames";
import { getLocalizedAlternates } from "../../../../../../i18n/alternates";
import { loadStackShare } from "../../../../../share-card/share-card-data";
import {
  buildShareMetadata,
  truncateShareDescription,
} from "../../../../../share-card/share-metadata";
import { loadBuilderCatalogs } from "../../../load-builder-catalogs";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "@/features/builder/builder-public-market-offer";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import {
  getAllComponentMarketOffers,
  loadBestBuilderPublicMarketOffers,
  type BuilderPublicComponentMarketOffer,
} from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import { BuilderComparisonToggle } from "../../../builder-comparison-entrypoints";
import { ConfigureWithComponentButton } from "../../../configure-with-component-button";
import { BuilderPublicMarketOfferCard } from "../../../builder-public-market-offer-card";
import { BuilderPublicMarketOfferComparisonTable } from "../../../builder-public-market-offer-comparison-table";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const [stack, t, tDetail, tSite] = await Promise.all([
    loadStackShare(slug),
    getTranslations({ locale, namespace: "ShareCard" }),
    getTranslations({ locale, namespace: "Builder.detail" }),
    getTranslations({ locale, namespace: "SiteMeta" }),
  ]);

  if (!stack) {
    return {};
  }

  const title = `${stack.brand} ${stack.model} — ${t("stackCategory")}`;

  return {
    title: `${title} | ByFPV`,
    alternates: getLocalizedAlternates(locale, `/builder/components/fc-esc-stack/${slug}`),
    ...buildShareMetadata({
      title,
      description:
        truncateShareDescription(stack.description) ??
        tDetail("metaDescriptionFallback"),
      path: getLocalizedPathname(locale, `/builder/components/fc-esc-stack/${slug}`),
      ogLocale: tSite("ogLocale"),
      type: "website",
    }),
  };
}

export default async function FcEscStackDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const catalogs = await loadBuilderCatalogs();
  const stack = catalogs.fcEscStacks.find((item) => item.slug === slug);
  if (!stack) notFound();
  const t = await getTranslations("Common");
  const tCard = await getTranslations("CatalogComponentCard");
  const tCategories = await getTranslations("Builder.categories");
  const tDetail = await getTranslations("Builder.detail");
  const notSpecified = (await getTranslations("SpecValue"))("notSpecified");
  const market = await getActiveMarketCountryCode();
  let offers: Record<string, BuilderPublicMarketOffer> = {};
  let allOffers: readonly BuilderPublicComponentMarketOffer[] = [];
  try {
    const runtime = getBuilderPublicMarketOffersRuntime();
    [offers, allOffers] = await Promise.all([
      loadBestBuilderPublicMarketOffers({
        repository: runtime.repository,
        market,
      }),
      getAllComponentMarketOffers({
        repository: runtime.repository,
        targetType: "bundle",
        targetId: stack.id,
        market,
      }),
    ]);
  } catch {
    // DATABASE_URL absent ou offres indisponibles — on continue sans offres
  }
  const marketOffer =
    offers[
      createBuilderPublicMarketOfferTargetKey("bundle", stack.id)
    ] ?? null;
  const headerPriceCents = marketOffer?.priceCents ?? stack.priceCents;
  const fc = stack.flightControllerSpecifications;
  const esc = stack.escSpecifications;
  return <main className="byfpv-builder-page px-5 py-8 sm:px-8"><article className="byfpv-builder-container max-w-5xl flex flex-col gap-8">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/builder/select/fc-esc-stack" className="text-sm font-semibold text-[var(--byfpv-muted)] underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline">{tDetail("backToStacks")}</Link>
        <ConfigureWithComponentButton target={{ kind: "fc-esc-stack", fcEscStackId: stack.id }} />
      </div>
      <BuilderComparisonToggle
        product={{
          category: "fc-esc-stack",
          slug: stack.slug,
          brand: stack.brand,
          model: stack.model,
        }}
      />
    </div>
    <header className="flex flex-col gap-5 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5 sm:flex-row sm:items-center">
      <div
        className="h-[120px] w-[120px] shrink-0 overflow-hidden rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] bg-contain bg-center bg-no-repeat"
        role={stack.imageUrl ? "img" : undefined}
        aria-label={stack.imageUrl ? t("componentImageAlt", { brand: stack.brand, model: stack.model }) : undefined}
        style={stack.imageUrl ? { backgroundImage: `url(${stack.imageUrl})` } : {}}
      >
        {stack.imageUrl ? (
          <span className="sr-only">{t("componentImageAlt", { brand: stack.brand, model: stack.model })}</span>
        ) : (
          <span className="flex h-full items-center justify-center px-2 text-center text-xs font-medium leading-tight text-[var(--byfpv-muted)]">{tCard("imageComingSoon")}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">{stack.brand}</p>
        <h1 className="mt-1 break-words text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">{stack.model}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center rounded-md bg-[var(--byfpv-surface)] px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">{tCategories("fc-esc-stack")}</span>
          <span className="inline-flex items-center rounded-md bg-[var(--byfpv-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--byfpv-muted)]">{stack.totalWeightGrams} g</span>
          {headerPriceCents !== null ? (
            <span className="text-2xl font-bold text-[var(--byfpv-accent-text)]">{formatComponentPrice(headerPriceCents)}</span>
          ) : (
            <span className="text-sm font-semibold text-[var(--byfpv-muted)]">{tDetail("priceUnavailable")}</span>
          )}
        </div>
      </div>
    </header>
    <div className="grid gap-5 md:grid-cols-3">
      <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5"><h2 className="text-xl font-bold text-[var(--byfpv-text)]">{tDetail("stackBundleHeading")}</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{stack.mountPatternMm} · {stack.fcEscConnection} · {stack.stackHeightMm === null ? notSpecified : `${stack.stackHeightMm} mm`}</p></section>
      <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5"><h2 className="text-xl font-bold text-[var(--byfpv-text)]">{tCategories("flight-controller")}</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{fc.mcu} · {fc.gyro} · {fc.uart_count === null ? notSpecified : `${fc.uart_count} UART`} · {tDetail("motorOutputs", { count: fc.motor_output_count })} · {fc.firmware}</p></section>
      <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5"><h2 className="text-xl font-bold text-[var(--byfpv-text)]">{tCategories("esc")}</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{esc.esc_type} · {esc.continuous_current_amps} A · {esc.burst_current_amps} A · {esc.firmware}</p></section>
    </div>
    <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5">
      <h2 className="text-xl font-bold text-[var(--byfpv-text)]">{tDetail("bestPublicOffer")}</h2>
      <p className="mt-2 text-sm text-[var(--byfpv-muted)]">
        {tDetail("marketNotice", { market })}
      </p>
      <div className="mt-4">
        <BuilderPublicMarketOfferCard offer={marketOffer} />
      </div>
    </section>
    <BuilderPublicMarketOfferComparisonTable offers={allOffers} />
  </article></main>;
}
