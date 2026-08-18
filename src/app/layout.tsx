import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import byfpvLogo from "./logos/ByFPV_logo_white.png";
import { HeaderAuthStatus } from "./header-auth-status";
import { SiteHeaderNav } from "./site-header-nav";
import { SiteFooter } from "./site-footer";
import "./globals.css";

export const metadata: Metadata = {
  title: "ByFPV",
  description:
    "ByFPV aide à construire une configuration de drone FPV compatible.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>
        <header className="byfpv-site-header relative px-4 py-3 sm:px-6 sm:py-5">
          <div className="mx-auto flex min-h-10 max-w-[1440px] items-center gap-4 sm:gap-6">
            <Link href="/" aria-label="ByFPV — retour à l’accueil" className="flex shrink-0 items-center">
              <Image
                src={byfpvLogo}
                alt="ByFPV"
                priority
                className="h-8 w-auto sm:h-9"
              />
            </Link>
            <span className="shrink-0 rounded-full bg-[var(--byfpv-surface-raised)] px-2 py-1 text-[11px] font-bold text-[var(--byfpv-accent)]">
              BETA
            </span>
            <SiteHeaderNav
              navLinks={
                <>
                  <Link
                    href="/builder"
                    className="text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:underline"
                  >
                    Builder
                  </Link>
                  <Link
                    href="/components"
                    className="text-sm font-medium !text-[var(--byfpv-muted)] underline-offset-4 hover:!text-[var(--byfpv-text)] hover:underline"
                  >
                    Composants
                  </Link>
                  <Link
                    href="/builder/saved"
                    className="rounded-[10px] bg-[var(--byfpv-surface-raised)] px-3 py-2.5 text-sm font-semibold text-[var(--byfpv-text)]"
                  >
                    Configurations
                  </Link>
                </>
              }
              desktopAuthStatus={<HeaderAuthStatus variant="desktop" />}
              mobileAuthStatus={<HeaderAuthStatus variant="mobile" />}
            />
          </div>
        </header>
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
