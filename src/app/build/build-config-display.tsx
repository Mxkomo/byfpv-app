import { resolveSavedBuilderConfiguration } from "../[locale]/builder/saved-builder-configurations";
import { createFrenchCompatTranslator } from "../[locale]/builder/builder-component-comparison";
import type { SavedBuilderConfiguration } from "../[locale]/builder/saved-builder-configurations";
import type { BuilderCatalogs } from "../[locale]/builder/load-builder-catalogs";
import {
  formatBuilderWeight,
  formatBuilderWeightSummary,
  getBuilderResult,
} from "@/features/builder/builder-result";
import { formatComponentPrice } from "@/features/builder/format-component-price";

export function formatNullablePrice(priceCents: number | null) {
  return priceCents === null ? "Prix inconnu" : formatComponentPrice(priceCents);
}

// Rendu partagé de la configuration résolue d'un build (compatibilité, poids,
// prix, composants) — utilisé par /build/[buildId] (page publique en lecture
// seule) et /community/[postId] (post communautaire, Phase A Étape 5), qui
// affichent tous deux "la configuration du build lié" de la même façon.
export function BuildConfigDisplay({
  build,
  catalogs,
}: {
  build: SavedBuilderConfiguration;
  catalogs: BuilderCatalogs;
}) {
  const resolution = resolveSavedBuilderConfiguration(build, catalogs);
  const result = getBuilderResult(
    resolution.sanitizedSelection,
    catalogs,
    createFrenchCompatTranslator(),
  );
  const statusLabel =
    result.status === "incomplete"
      ? "Configuration incomplète"
      : result.status === "compatible"
        ? "Compatible"
        : result.status === "missing-data"
          ? "Compatibilité partielle — données manquantes"
          : "Incompatible";

  return (
    <>
      {resolution.withdrawnStack ? (
        <p
          role="status"
          className="rounded-md border border-amber-500/40 bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold leading-6 text-amber-300"
        >
          Stack retirée — {resolution.withdrawnStack.bundleModel}.
        </p>
      ) : null}
      {resolution.isPartiallySanitized ? (
        <p className="text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
          Certains composants ne sont plus disponibles ou compatibles.
        </p>
      ) : null}

      {result.status === "incomplete" ? (
        <section className="byfpv-builder-panel p-5">
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            Configuration incomplète
          </h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
            {result.missingComponents.map((component) => (
              <li key={component}>{component}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="byfpv-builder-panel p-5">
          <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
            Compatibilité
          </h2>
          <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
            {statusLabel}
          </p>
        </article>
        <article className="byfpv-builder-panel p-5">
          <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
            Poids total
          </h2>
          <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
            {formatBuilderWeightSummary(result.weight)}
          </p>
        </article>
        <article className="byfpv-builder-panel p-5">
          <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
            Prix total
          </h2>
          <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
            {formatNullablePrice(result.price.totalCents)}
          </p>
        </article>
      </section>

      {result.lines.length > 0 ? (
        <section>
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            Composants
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.lines.map((line) => (
              <article key={line.slug} className="byfpv-builder-panel p-5">
                <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
                  {line.category}
                </p>
                <h3 className="mt-1 break-words text-lg font-bold tracking-normal text-[var(--byfpv-text)]">
                  {line.brand} — {line.model}
                </h3>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-medium text-[var(--byfpv-muted)]">
                      Quantité
                    </dt>
                    <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                      {line.quantity}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-[var(--byfpv-muted)]">
                      Sous-total prix
                    </dt>
                    <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                      {formatNullablePrice(line.subtotalPriceCents)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-[var(--byfpv-muted)]">
                      Sous-total poids
                    </dt>
                    <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                      {formatBuilderWeight(line.subtotalWeightGrams)}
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
