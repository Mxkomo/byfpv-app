import type { Metadata } from "next";
import Link from "next/link";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { MarketSelector } from "./market-selector";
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
        <header className="border-b border-zinc-200 bg-white/80 px-6 py-4 sm:px-10">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <nav
              aria-label="Navigation principale"
              className="flex flex-wrap items-center gap-4"
            >
              <Link
                href="/"
                className="text-lg font-bold tracking-normal text-zinc-950"
              >
                ByFPV
              </Link>
              <Link
                href="/builder"
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Configurateur
              </Link>
              <Link
                href="/components"
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Composants
              </Link>
            </nav>
            <MarketSelector activeCountryCode={activeMarket} />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
