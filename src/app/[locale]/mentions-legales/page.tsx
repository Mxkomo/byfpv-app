import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../i18n/navigation";
import { COMPARATOR_METHOD_PATH } from "../../comparator-method-link";
import { LegalPageSection } from "../../legal-page-section";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal.mentions");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: true },
  };
}

export default async function MentionsLegalesPage() {
  const t = await getTranslations("Legal.mentions");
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
        </header>

        <LegalPageSection title={t("publisher.title")}>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="font-medium text-[var(--byfpv-muted)]">
                {t("publisher.nameLabel")}
              </dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                {t("publisher.name")}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--byfpv-muted)]">
                {t("publisher.contactLabel")}
              </dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                <a
                  href="mailto:contact@byfpv.app"
                  className="text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
                >
                  contact@byfpv.app
                </a>
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-medium text-[var(--byfpv-muted)]">
                {t("publisher.natureLabel")}
              </dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                {t("publisher.nature")}
              </dd>
            </div>
          </dl>
        </LegalPageSection>

        <LegalPageSection title={t("hosting.title")}>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="font-medium text-[var(--byfpv-muted)]">
                {t("hosting.hostLabel")}
              </dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                {t("hosting.host")}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--byfpv-muted)]">
                {t("hosting.siteLabel")}
              </dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                <a
                  href="https://vercel.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
                >
                  vercel.com
                </a>
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-medium text-[var(--byfpv-muted)]">
                {t("hosting.addressLabel")}
              </dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                {t("hosting.address")}
              </dd>
            </div>
          </dl>
        </LegalPageSection>

        <LegalPageSection title={t("affiliateLinks.title")}>
          <p>
            {t.rich("affiliateLinks.body", {
              link: (chunks) => (
                <Link
                  href={COMPARATOR_METHOD_PATH}
                  className="text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </LegalPageSection>

        <LegalPageSection title={t("intellectualProperty.title")}>
          <p>{t("intellectualProperty.body")}</p>
        </LegalPageSection>
      </section>
    </main>
  );
}
