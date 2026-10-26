import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import Link from "next/link";
import { getLanguageName } from "../i18n/language-names";
import { getLocalizedPathname } from "../i18n/pathnames";
import byfpvLogo from "./logos/ByFPV_logo_white.png";
import { HeaderAuthStatus } from "./header-auth-status";
import { LanguageSelector } from "./language-selector";
import { SiteHeaderNav } from "./site-header-nav";
import { SiteFooter } from "./site-footer";
import { ComparisonCartBadge } from "./comparison-cart-badge";
import { BuilderComparisonSelectionProvider } from "./[locale]/builder/builder-comparison-selection-provider";
import { BUILDER_COMPARISON_MAX_PRODUCTS } from "./[locale]/builder/builder-comparison-selection";
import { SITE_URL } from "../lib/site-url";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SiteMeta");
  const description = t("description");

  return {
    metadataBase: new URL(SITE_URL),
    title: "ByFPV",
    description,
    openGraph: {
      type: "website",
      locale: t("ogLocale"),
      siteName: "ByFPV",
      title: "ByFPV",
      description,
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#e8520a",
};

const NAV_LINK_CLASSNAME =
  "rounded-[10px] bg-[var(--byfpv-surface-raised)] px-3 py-2.5 text-sm font-semibold !text-[var(--byfpv-text)]";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const t = await getTranslations("SiteHeader");
  const tLanguage = await getTranslations("LanguageSelector");
  // Functions can't cross the server/client boundary as props, and the
  // comparison cart only ever holds 1..BUILDER_COMPARISON_MAX_PRODUCTS
  // items — precompute every possible aria-label server-side instead of
  // passing a translator function down.
  const comparisonBadgeAriaLabels = Array.from(
    { length: BUILDER_COMPARISON_MAX_PRODUCTS },
    (_, index) => t("comparisonBadgeAriaLabel", { count: index + 1 }),
  );
  const comparisonBadge = (
    <ComparisonCartBadge locale={locale} ariaLabels={comparisonBadgeAriaLabels} />
  );
  const languageSelector = (
    <LanguageSelector
      locale={locale}
      label={tLanguage("label")}
      ariaLabel={tLanguage("changeAriaLabel", {
        label: getLanguageName(locale),
      })}
    />
  );

  return (
    <html lang={locale}>
      <body>
        <BuilderComparisonSelectionProvider>
          <header className="byfpv-site-header relative px-4 py-3 sm:px-6 sm:py-5">
            <div className="mx-auto flex min-h-10 max-w-[1440px] items-center gap-4 sm:gap-6">
              <Link
                href={getLocalizedPathname(locale, "/")}
                aria-label={t("logoAlt")}
                className="flex shrink-0 items-center"
              >
                <Image
                  src={byfpvLogo}
                  alt="ByFPV"
                  priority
                  className="h-8 w-auto sm:h-9"
                />
              </Link>
              <span className="shrink-0 rounded-full bg-[var(--byfpv-surface-raised)] px-2 py-1 text-[11px] font-bold text-[var(--byfpv-accent-text)]">
                {t("beta")}
              </span>
              <SiteHeaderNav
                mainNavLabel={t("mainNavLabel")}
                openMenuLabel={t("openMenu")}
                closeMenuLabel={t("closeMenu")}
                comparisonBadge={comparisonBadge}
                navLinks={
                  <>
                    <Link
                      href={getLocalizedPathname(locale, "/builder")}
                      className={NAV_LINK_CLASSNAME}
                    >
                      {t("nav.builder")}
                    </Link>
                    <Link
                      href={getLocalizedPathname(locale, "/builds")}
                      className={NAV_LINK_CLASSNAME}
                    >
                      {t("nav.referenceBuilds")}
                    </Link>
                    <Link
                      href={getLocalizedPathname(locale, "/components")}
                      className={NAV_LINK_CLASSNAME}
                    >
                      {t("nav.components")}
                    </Link>
                    <Link
                      href={getLocalizedPathname(locale, "/builder/saved")}
                      className={NAV_LINK_CLASSNAME}
                    >
                      {t("nav.savedConfigurations")}
                    </Link>
                    <Link
                      href={getLocalizedPathname(locale, "/community")}
                      className={NAV_LINK_CLASSNAME}
                    >
                      {t("nav.community")}
                    </Link>
                  </>
                }
                desktopAuthStatus={
                  <HeaderAuthStatus variant="desktop" locale={locale} />
                }
                mobileAuthStatus={
                  <HeaderAuthStatus variant="mobile" locale={locale} />
                }
                languageSelector={languageSelector}
              />
            </div>
          </header>
          {children}
          <SiteFooter locale={locale} />
        </BuilderComparisonSelectionProvider>
        <Analytics />
      </body>
    </html>
  );
}
