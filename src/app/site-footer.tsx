import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { getLocalizedPathname } from "../i18n/pathnames";
import { COMPARATOR_METHOD_PATH } from "./comparator-method-link";
import { GUIDES_INDEX_PATH } from "../features/guides/guides";

export async function SiteFooter({ locale }: { locale: string }) {
  const t = await getTranslations("SiteFooter");
  const mentionsHref = getLocalizedPathname(locale, "/mentions-legales");
  const confidentialiteHref = getLocalizedPathname(locale, "/confidentialite");
  const comparatorHref = getLocalizedPathname(locale, COMPARATOR_METHOD_PATH);
  const guidesHref = getLocalizedPathname(locale, GUIDES_INDEX_PATH);

  return (
    <footer className="border-t border-[var(--byfpv-border)] bg-[var(--byfpv-surface)]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center gap-1 px-4 py-3 text-center text-xs text-[var(--byfpv-muted)] sm:px-6">
        <p>
          {t("affiliateNotice")}{" "}
          <Link
            href={mentionsHref}
            className="text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
          >
            {t("learnMore")}
          </Link>
        </p>
        <p>
          <Link
            href={guidesHref}
            className="underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            {t("guides")}
          </Link>
          {" · "}
          <Link
            href={mentionsHref}
            className="underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            {t("legalNotice")}
          </Link>
          {" · "}
          <Link
            href={confidentialiteHref}
            className="underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            {t("privacyPolicy")}
          </Link>
          {" · "}
          <Link
            href={comparatorHref}
            className="underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            {t("comparatorMethod")}
          </Link>
        </p>
      </div>
    </footer>
  );
}
