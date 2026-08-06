"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { removeFcEscStack, selectFcEscStack } from "../../builder-fc-esc-stack-selection";
import type { BuilderCatalogs } from "../../load-builder-catalogs";
import { useBuilderSelection } from "../../builder-selection-provider";
import { useSanitizedBuilderSelection } from "../../use-sanitized-builder-selection";
import { evaluateFcEscStackCompatibility } from "../../fc-esc-stack-compatibility";
import { formatComponentPrice } from "../../../../features/builder/format-component-price";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";
import { FcEscStackSelectionEmptyState } from "./stack-selection-empty-state";
import { BuilderComparisonToggle } from "../../builder-comparison-entrypoints";

export function FcEscStackSelectionPage({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const router = useRouter();
  const { setSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const blocked = selection.escId !== "" || selection.flightControllerId !== "";
  const stacks = catalogs.fcEscStacks;

  if (!isReady) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="byfpv-builder-container">
          <p role="status" className="text-[var(--byfpv-muted)]">
            Chargement des stacks…
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container">
        <Link
          href="/builder"
          className="text-sm font-semibold text-[var(--byfpv-muted)] underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
        >
          Retour à la configuration
        </Link>
        <h1 className="mt-6 text-[30px] font-bold sm:text-[34px]">
          Choisir une stack FC + ESC
        </h1>
        <p className="mt-2 max-w-3xl text-base text-[var(--byfpv-muted)]">
          Une stack remplace l&apos;ESC et le contrôleur de vol autonomes par
          un ensemble cohérent.
        </p>
        {blocked ? (
          <p className="byfpv-builder-panel mt-5 p-4 text-sm text-[var(--byfpv-muted)]">
            Un ESC ou un contrôleur de vol séparé est déjà sélectionné.
            Retirez-les pour utiliser une stack.
          </p>
        ) : null}
        {selection.fcEscStackId ? (
          <button
            type="button"
            className="mt-5 rounded-[10px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold"
            onClick={() => setSelection(removeFcEscStack(selection))}
          >
            Retirer la stack
          </button>
        ) : null}
        {stacks.length === 0 ? (
          <FcEscStackSelectionEmptyState />
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {stacks.map((stack) => {
              const compatibility = evaluateFcEscStackCompatibility({
                stack,
                selection,
                catalogs,
              });
              const statusLabel =
                compatibility.status === "compatible"
                  ? "Compatible"
                  : compatibility.status === "incompatible"
                    ? "Incompatible"
                    : "À vérifier";
              const offer =
                marketOffers[
                  createBuilderPublicMarketOfferTargetKey("bundle", stack.id)
                ] ?? null;
              const offerPriceCents =
                getBestKnownBuilderPublicMarketOfferPriceCents(offer);
              const isListingPrice =
                offerPriceCents !== null && offer?.scope === "listing";

              return (
                <article key={stack.id} className="byfpv-builder-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="text-xl font-bold">
                      {stack.brand} — {stack.model}
                    </h2>
                    <p
                      className={`rounded-full bg-[var(--byfpv-surface-raised)] px-2.5 py-2 text-xs font-semibold ${
                        compatibility.status === "compatible"
                          ? "text-[var(--byfpv-success)]"
                          : compatibility.status === "incompatible"
                            ? "text-[var(--byfpv-danger)]"
                            : "text-[var(--byfpv-accent)]"
                      }`}
                    >
                      {statusLabel}
                    </p>
                  </div>
                  <p className="mt-3 text-sm text-[var(--byfpv-muted)]">
                    {stack.mountPatternMm} · {stack.fcEscConnection} ·{" "}
                    {stack.totalWeightGrams} g
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {formatComponentPrice(offerPriceCents ?? stack.priceCents)}
                  </p>
                  {isListingPrice ? (
                    <p className="mt-1 text-xs text-[var(--byfpv-muted)]">
                      Prix de l’annonce
                    </p>
                  ) : null}
                  <ul className="mt-3 space-y-1 text-sm leading-6 text-[var(--byfpv-muted)]">
                    {compatibility.messages.map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      className="inline-flex min-h-11 items-center rounded-[10px] border border-[var(--byfpv-border)] px-4 text-sm font-semibold"
                      href={`/builder/components/fc-esc-stack/${stack.slug}`}
                    >
                      Voir la fiche
                    </Link>
                    <button
                      type="button"
                      disabled={
                        blocked || compatibility.status === "incompatible"
                      }
                      className="byfpv-accent-button min-h-11 px-4 text-sm"
                      onClick={() => {
                        setSelection(selectFcEscStack(selection, stack.id));
                        router.push("/builder");
                      }}
                    >
                      Sélectionner
                    </button>
                    <BuilderComparisonToggle
                      compact
                      product={{
                        category: "fc-esc-stack",
                        slug: stack.slug,
                        brand: stack.brand,
                        model: stack.model,
                      }}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
