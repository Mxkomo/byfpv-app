import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../i18n/navigation";
import { LegalPageSection } from "../../legal-page-section";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal.privacy");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: true },
  };
}

export default async function ConfidentialitePage() {
  const t = await getTranslations("Legal.privacy");
  const tCommon = await getTranslations("Components");
  const emailLink = (chunks: React.ReactNode) => (
    <a
      href="mailto:contact@byfpv.app"
      className="text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
    >
      {chunks}
    </a>
  );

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

        <LegalPageSection title={t("dataCollected.title")}>
          <p>{t("dataCollected.intro")}</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>{t("dataCollected.account")}</li>
            <li>{t("dataCollected.profile")}</li>
            <li>{t("dataCollected.configurations")}</li>
          </ul>
        </LegalPageSection>

        <LegalPageSection title={t("dataUsage.title")}>
          <p>{t("dataUsage.intro")}</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>{t("dataUsage.login")}</li>
            <li>{t("dataUsage.sync")}</li>
            <li>{t("dataUsage.personalize")}</li>
          </ul>
        </LegalPageSection>

        <LegalPageSection title={t("retention.title")}>
          <p>{t.rich("retention.body", { email: emailLink })}</p>
        </LegalPageSection>

        <LegalPageSection title={t("rights.title")}>
          <p>{t("rights.intro")}</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>{t("rights.access")}</li>
            <li>{t("rights.rectification")}</li>
            <li>{t("rights.erasure")}</li>
            <li>{t("rights.portability")}</li>
          </ul>
          <p>{t.rich("rights.exercise", { email: emailLink })}</p>
        </LegalPageSection>

        <LegalPageSection title={t("localStorage.title")}>
          <p>{t("localStorage.body")}</p>
        </LegalPageSection>

        <LegalPageSection title={t("cookies.title")}>
          <p>{t("cookies.body")}</p>
        </LegalPageSection>

        <LegalPageSection title={t("contact.title")}>
          <p>{t.rich("contact.body", { email: emailLink })}</p>
        </LegalPageSection>
      </section>
    </main>
  );
}
