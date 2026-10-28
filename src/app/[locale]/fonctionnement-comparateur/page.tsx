import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../i18n/navigation";
import { LegalPageSection } from "../../legal-page-section";

// Art. D111-7 du Code de la consommation. Every statement here describes the
// code as it runs: selectBestBuilderPublicMarketOffer (best offer),
// getAllComponentMarketOffers (price table), BUILDER_PUBLIC_MARKET_OFFER_
// PRICE_MAX_AGE_DAYS and scripts/refresh-market-offers.ts (daily refresh,
// 3 "not found" readings). Change them together.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal.comparator");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: true },
  };
}

const RANKING_CRITERIA = [
  "variant",
  "availability",
  "computable",
  "price",
  "tie",
] as const;

export default async function FonctionnementComparateurPage() {
  const t = await getTranslations("Legal.comparator");
  const tCommon = await getTranslations("Components");

  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-3xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/"
            className="text-sm font-semibold text-[var(--byfpv-muted)] underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            {tCommon("backToHome")}
          </Link>
          <h1 className="mt-4 break-words text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-4 text-base leading-7 text-[var(--byfpv-text)]">
            {t("intro")}
          </p>
        </header>

        <LegalPageSection title={t("merchants.title")}>
          <p>{t("merchants.list")}</p>
          <p>{t("merchants.scope")}</p>
          <p>{t("merchants.notExhaustive")}</p>
        </LegalPageSection>

        <LegalPageSection title={t("ranking.title")}>
          <p>{t("ranking.best")}</p>
          <ol className="list-decimal space-y-1 pl-5">
            {RANKING_CRITERIA.map((criterion) => (
              <li key={criterion}>{t(`ranking.${criterion}`)}</li>
            ))}
          </ol>
          <p>{t("ranking.table")}</p>
          <p className="font-semibold text-[var(--byfpv-text)]">
            {t("ranking.neutral")}
          </p>
          <p>{t("ranking.excluded")}</p>
        </LegalPageSection>

        <LegalPageSection title={t("remuneration.title")}>
          <p>{t("remuneration.affiliate")}</p>
          <p>{t("remuneration.noOther")}</p>
          <p>{t("remuneration.noEffect")}</p>
        </LegalPageSection>

        <LegalPageSection title={t("prices.title")}>
          <p>{t("prices.components")}</p>
          <p>{t("prices.lots")}</p>
          <p>{t("prices.conditions")}</p>
        </LegalPageSection>

        <LegalPageSection title={t("updates.title")}>
          <p>{t("updates.daily")}</p>
          <p>{t("updates.maxAge")}</p>
          <p>{t("updates.removed")}</p>
        </LegalPageSection>
      </section>
    </main>
  );
}
