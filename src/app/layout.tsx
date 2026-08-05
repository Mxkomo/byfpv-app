import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { MarketSelectorMenu } from "./market-selector-menu";
import byfpvLogo from "./logos/ByFPV_logo_white.png";
import "./globals.css";

export const metadata: Metadata = {
  title: "ByFPV",
  description:
    "ByFPV aide à construire une configuration de drone FPV compatible.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const activeMarket = await getActiveMarketCountryCode();

  return (
    <html lang="fr">
      <body>
        <header className="byfpv-site-header px-4 py-3 sm:px-6 sm:py-5">
          <div className="mx-auto flex min-h-10 max-w-[1440px] flex-wrap items-center gap-4 sm:gap-6">
            <nav
              aria-label="Navigation principale"
              className="flex min-w-0 flex-1 flex-wrap items-center gap-4 sm:gap-6"
            >
              <Link href="/" aria-label="ByFPV — retour à l’accueil" className="flex items-center">
                <Image
                  src={byfpvLogo}
                  alt="ByFPV"
                  priority
                  className="h-8 w-auto sm:h-9"
                />
              </Link>
              <span className="rounded-full bg-[var(--byfpv-surface-raised)] px-2 py-1 text-[11px] font-bold text-[var(--byfpv-accent)]">
                BETA
              </span>
              <span className="hidden flex-1 sm:block" />
              <Link
                href="/builder"
                className="text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:underline"
              >
                Builder
              </Link>
              <Link
                href="/components"
                className="text-sm font-medium text-[var(--byfpv-muted)] underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
              >
                Composants
              </Link>
              <Link
                href="/builder/saved"
                className="rounded-[10px] bg-[var(--byfpv-surface-raised)] px-3 py-2.5 text-sm font-semibold text-[var(--byfpv-text)]"
              >
                Configurations
              </Link>
            </nav>
            <MarketSelectorMenu activeCountryCode={activeMarket} />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
