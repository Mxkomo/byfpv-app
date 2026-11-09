import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../i18n/navigation";
import { getLocalizedAlternates } from "../../../i18n/alternates";
import {
  getGuidePath,
  GUIDES,
  GUIDES_INDEX_PATH,
  isGuideLocale,
} from "@/features/guides/guides";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Guides.index" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocalizedAlternates(locale, GUIDES_INDEX_PATH),
  };
}

export default async function GuidesIndexRoute({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Guides" });
  const guideLocale = isGuideLocale(locale) ? locale : "fr";

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <h1 className="text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {t("index.title")}
          </h1>
          <p className="mt-4 text-base leading-7 text-[var(--byfpv-text)]">{t("index.intro")}</p>
        </header>

        <ul className="grid gap-4 md:grid-cols-2">
          {GUIDES.map((guide) => (
            <li key={guide.id} className="byfpv-builder-panel flex flex-col p-5">
              <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
                <Link href={getGuidePath(guide, guideLocale)} className="hover:!underline">
                  {t(`guides.${guide.id}.h1`)}
                </Link>
              </h2>
              <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
                {t(`guides.${guide.id}.description`)}
              </p>
              <Link
                href={getGuidePath(guide, guideLocale)}
                aria-hidden="true"
                tabIndex={-1}
                className="mt-4 text-sm font-semibold !text-[var(--byfpv-accent-text)] hover:!underline"
              >
                {t("index.readGuide")}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
