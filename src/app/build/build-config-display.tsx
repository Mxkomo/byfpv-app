import { getLocale, getTranslations } from "next-intl/server";
import { resolveSavedBuilderConfiguration } from "../[locale]/builder/saved-builder-configurations";
import { createFrenchCompatTranslator } from "../[locale]/builder/builder-component-comparison";
import type { SavedBuilderConfiguration } from "../[locale]/builder/saved-builder-configurations";
import type { BuilderCatalogs } from "../[locale]/builder/load-builder-catalogs";
import { resolveBuilderResultLineOffer } from "../[locale]/builder/builder-selection-adapters";
import {
  applyBuilderPublicMarketOfferPrices,
  formatBuilderWeight,
  formatBuilderWeightSummary,
  getBuilderResult,
} from "@/features/builder/builder-result";
import {
  formatComponentPrice,
  formatNullableComponentPrice,
} from "@/features/builder/format-component-price";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";

// Rendu partagé de la configuration résolue d'un build (compatibilité, poids,
// prix, composants) — utilisé par /build/[buildId] (page publique en lecture
// seule) et /community/[postId] (post communautaire, Phase A Étape 5), qui
// affichent tous deux "la configuration du build lié" de la même façon.
export async function BuildConfigDisplay({
  build,
  catalogs,
}: {
  build: SavedBuilderConfiguration;
  catalogs: BuilderCatalogs;
}) {
  const [t, tResult, tCategories, tSpec, tPack] = await Promise.all([
    getTranslations("BuildConfigDisplay"),
    getTranslations("Builder.result"),
    getTranslations("Builder.categories"),
    getTranslations("SpecValue"),
    getTranslations("OfferPack"),
  ]);
  const weightLabels = {
    unknown: tSpec("weightUnknown"),
    partial: (knownWeight: string) => tSpec("weightPartial", { knownWeight }),
  };
  const unknownPrice = tSpec("unknownPrice");
  const locale = await getLocale();
  const resolution = resolveSavedBuilderConfiguration(build, catalogs);
  const baseResult = getBuilderResult(
    resolution.sanitizedSelection,
    catalogs,
    createFrenchCompatTranslator(),
  );
  // Same pricing as the Builder result page: each line gets its best
  // proposable offer on the visitor's market (cheapest, unavailable offers
  // left out), and the total is recomputed from those prices. Catalog
  // price_cents alone is null for every real component, which showed
  // "Prix inconnu" on every shared build and community post.
  const marketOffers = await loadBestMarketOffersSafely(
    await getActiveMarketCountryCode(),
  );
  const result = applyBuilderPublicMarketOfferPrices({
    result: baseResult,
    offers: baseResult.lines.map((line) =>
      resolveBuilderResultLineOffer({ line, catalogs, marketOffers }),
    ),
  });
  const unpricedCategories = result.lines
    .filter((line) => line.priceSource === "unavailable")
    .map((line) => tCategories(line.slug));
  const unverifiedPackCategories = result.lines
    .filter((line) => line.priceSource === "unverified-pack")
    .map((line) => tCategories(line.slug));
  const statusLabel =
    result.status === "incomplete"
      ? tResult("incomplete.title")
      : tResult(`checkStatus.${result.status}`);

  return (
    <>
      {resolution.withdrawnStack ? (
        <p
          role="status"
          className="rounded-md border border-amber-500/40 bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold leading-6 text-amber-300"
        >
          {t("withdrawnStack", { model: resolution.withdrawnStack.bundleModel })}
        </p>
      ) : null}
      {resolution.isPartiallySanitized ? (
        <p className="text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
          {t("partiallySanitized")}
        </p>
      ) : null}

      {result.status === "incomplete" ? (
        <section className="byfpv-builder-panel p-5">
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {tResult("incomplete.title")}
          </h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
            {result.missingComponentSlugs.map((slug) => (
              <li key={slug}>{tResult(`missingComponent.${slug}`)}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="byfpv-builder-panel p-5">
          <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {t("compatibility")}
          </h2>
          <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
            {statusLabel}
          </p>
        </article>
        <article className="byfpv-builder-panel p-5">
          <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {t("totalWeight")}
          </h2>
          <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
            {formatBuilderWeightSummary(result.weight, weightLabels)}
          </p>
        </article>
        <article className="byfpv-builder-panel p-5">
          <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {result.price.totalCents === null
              ? t("totalPrice")
              : result.price.isExact
                ? tResult("exactTotalPrice")
                : tResult("informativeTotalPrice")}
          </h2>
          <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
            {formatNullableComponentPrice(result.price.totalCents, unknownPrice, locale)}
          </p>
          {result.price.totalCents !== null && !result.price.isExact ? (
            <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
              {tResult("priceNotExactNotice", {
                exactNote:
                  result.price.exactSubtotalCents > 0
                    ? tResult("exactSubtotalNote", {
                        amount: formatComponentPrice(
                          result.price.exactSubtotalCents,
                          locale,
                        ),
                      })
                    : "",
              })}
            </p>
          ) : null}
          {unpricedCategories.length > 0 ? (
            <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
              {tResult("excludedFromTotal", {
                categories: unpricedCategories.join(", "),
              })}
            </p>
          ) : null}
          {unverifiedPackCategories.length > 0 ? (
            <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
              {tPack("excludedFromTotal", {
                categories: unverifiedPackCategories.join(", "),
              })}
            </p>
          ) : null}
        </article>
      </section>

      {result.lines.length > 0 ? (
        <section>
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {t("components")}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.lines.map((line) => (
              <article key={line.slug} className="byfpv-builder-panel p-5">
                <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
                  {tCategories(line.slug)}
                </p>
                <h3 className="mt-1 break-words text-lg font-bold tracking-normal text-[var(--byfpv-text)]">
                  {line.brand} — {line.model}
                </h3>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-medium text-[var(--byfpv-muted)]">
                      {tResult("line.quantity")}
                    </dt>
                    <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                      {line.quantity}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-[var(--byfpv-muted)]">
                      {tResult("line.subtotalPrice")}
                    </dt>
                    <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                      {line.purchase?.kind === "unverified-pack"
                        ? tPack("unverifiedShort")
                        : formatNullableComponentPrice(line.subtotalPriceCents, unknownPrice, locale)}
                    </dd>
                    {line.purchase?.kind === "packs" ? (
                      <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
                        {tPack("toBuy", {
                          packCount: line.purchase.packCount,
                          packUnitCount: line.purchase.packUnitCount,
                        })}
                      </p>
                    ) : line.purchase?.kind === "unverified-pack" ? (
                      <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
                        {tPack("unverified")}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <dt className="font-medium text-[var(--byfpv-muted)]">
                      {tResult("line.subtotalWeight")}
                    </dt>
                    <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                      {formatBuilderWeight(line.subtotalWeightGrams, weightLabels)}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
