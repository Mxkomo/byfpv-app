import { notFound } from "next/navigation";
import Link from "next/link";
import { loadBuilderCatalogs } from "../../../load-builder-catalogs";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "@/features/builder/builder-public-market-offer";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import {
  getAllComponentMarketOffers,
  loadBestBuilderPublicMarketOffers,
  type BuilderPublicComponentMarketOffer,
} from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import { BuilderComparisonToggle } from "../../../builder-comparison-entrypoints";
import { BuilderPublicMarketOfferCard } from "../../../builder-public-market-offer-card";
import { BuilderPublicMarketOfferComparisonTable } from "../../../builder-public-market-offer-comparison-table";

export default async function FcEscStackDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const catalogs = await loadBuilderCatalogs();
  const stack = catalogs.fcEscStacks.find((item) => item.slug === slug);
  if (!stack) notFound();
  const market = await getActiveMarketCountryCode();
  let offers: Record<string, BuilderPublicMarketOffer> = {};
  let allOffers: readonly BuilderPublicComponentMarketOffer[] = [];
  try {
    const runtime = getBuilderPublicMarketOffersRuntime();
    [offers, allOffers] = await Promise.all([
      loadBestBuilderPublicMarketOffers({
        repository: runtime.repository,
        market,
      }),
      getAllComponentMarketOffers({
        repository: runtime.repository,
        targetType: "bundle",
        targetId: stack.id,
        market,
      }),
    ]);
  } catch {
    // DATABASE_URL absent ou offres indisponibles — on continue sans offres
  }
  const marketOffer =
    offers[
      createBuilderPublicMarketOfferTargetKey("bundle", stack.id)
    ] ?? null;
  const fc = stack.flightControllerSpecifications;
  const esc = stack.escSpecifications;
  return <main className="byfpv-builder-page px-5 py-8 sm:px-8"><article className="byfpv-builder-container max-w-5xl">
    <div className="flex flex-wrap items-center gap-4">
      <Link href="/builder/select/fc-esc-stack" className="text-sm font-semibold text-[var(--byfpv-muted)] underline-offset-4 hover:underline">Retour aux stacks</Link>
      <BuilderComparisonToggle
        product={{
          category: "fc-esc-stack",
          slug: stack.slug,
          brand: stack.brand,
          model: stack.model,
        }}
      />
    </div>
    <header className="mt-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-[var(--byfpv-accent)]">Stack FC + ESC</p>
      <h1 className="mt-2 text-[30px] font-bold sm:text-[34px]">{stack.brand} — {stack.model}</h1>
      <p className="mt-4 text-lg font-semibold">
        {stack.priceCents !== null ? `${formatComponentPrice(stack.priceCents)} · ` : ""}
        {stack.totalWeightGrams} g
      </p>
    </header>
    <div className="mt-8 grid gap-5 md:grid-cols-3">
      <section className="byfpv-builder-panel p-5"><h2 className="text-xl font-bold">Bundle</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{stack.mountPatternMm} · {stack.fcEscConnection} · {stack.stackHeightMm ?? "Hauteur non renseignée"} mm</p></section>
      <section className="byfpv-builder-panel p-5"><h2 className="text-xl font-bold">Flight Controller</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{fc.mcu} · {fc.gyro} · {fc.uart_count ?? "UART non renseigné"}{fc.uart_count !== null ? " UART" : ""} · {fc.motor_output_count} sorties · {fc.firmware}</p></section>
      <section className="byfpv-builder-panel p-5"><h2 className="text-xl font-bold">ESC</h2><p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">{esc.esc_type} · {esc.continuous_current_amps} A · {esc.burst_current_amps} A · {esc.firmware}</p></section>
    </div>
    <section className="byfpv-builder-panel mt-5 p-5">
      <h2 className="text-xl font-bold">Meilleure offre publique</h2>
      <p className="mt-2 text-sm text-[var(--byfpv-muted)]">
        Marché {market}. Le lien sortant est vérifié côté serveur.
      </p>
      <div className="mt-4">
        <BuilderPublicMarketOfferCard offer={marketOffer} />
      </div>
    </section>
    <div className="mt-5">
      <BuilderPublicMarketOfferComparisonTable offers={allOffers} />
    </div>
  </article></main>;
}
