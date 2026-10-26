import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../i18n/navigation";
import { getLocalizedAlternates } from "../../../i18n/alternates";
import {
  getReferenceBuildPath,
  isReferenceBuildLocale,
  REFERENCE_BUILDS,
  REFERENCE_BUILDS_INDEX_PATH,
} from "@/features/reference-builds/reference-builds";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ReferenceBuilds.index" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocalizedAlternates(locale, REFERENCE_BUILDS_INDEX_PATH),
  };
}

export default async function ReferenceBuildsIndexRoute({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ReferenceBuilds" });
  const buildLocale = isReferenceBuildLocale(locale) ? locale : "fr";

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <p className="text-sm font-semibold text-[var(--byfpv-muted)]">{t("index.eyebrow")}</p>
          <h1 className="mt-2 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {t("index.title")}
          </h1>
          <p className="mt-4 text-base leading-7 text-[var(--byfpv-text)]">{t("index.intro")}</p>
        </header>

        {REFERENCE_BUILDS.length === 0 ? (
          <p className="text-sm text-[var(--byfpv-muted)]">{t("index.empty")}</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {REFERENCE_BUILDS.map((build) => (
              <li key={build.id} className="byfpv-builder-panel flex flex-col p-5">
                <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
                  {t(`builds.${build.id}.name`)}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
                  {t(`builds.${build.id}.description`)}
                </p>
                <Link
                  href={getReferenceBuildPath(build, buildLocale)}
                  className="mt-4 text-sm font-semibold text-[var(--byfpv-accent-text)] hover:underline"
                >
                  {t("index.viewBuild")}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
