import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderCatalogs } from "../../[locale]/builder/load-builder-catalogs";
import { parseCloudSavedBuildRecords } from "../../[locale]/builder/saved-builder-configurations-cloud-merge";
import { resolveSavedBuilderConfiguration } from "../../[locale]/builder/saved-builder-configurations";
import { createFrenchCompatTranslator } from "../../[locale]/builder/builder-component-comparison";
import {
  formatBuilderWeight,
  formatBuilderWeightSummary,
  getBuilderResult,
} from "@/features/builder/builder-result";
import { formatComponentPrice } from "@/features/builder/format-component-price";

const USER_SAVED_BUILDS_TABLE = "user_saved_builds";
const PROFILES_TABLE = "profiles";

type PublicSavedBuildRow = {
  build_id: string;
  name: string;
  selection: unknown;
  created_at: string;
  updated_at: string;
  description: string | null;
  photo_url: string | null;
  user_id: string;
};

type PublicProfileRow = {
  username: string | null;
};

function formatNullablePrice(priceCents: number | null) {
  return priceCents === null ? "Prix inconnu" : formatComponentPrice(priceCents);
}

export default async function SharedBuildRoute({
  params,
}: {
  params: Promise<{ buildId: string }>;
}) {
  const { buildId } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .select("build_id, name, selection, created_at, updated_at, description, photo_url, user_id")
    .eq("build_id", buildId)
    .eq("is_public", true)
    .maybeSingle<PublicSavedBuildRow>();

  if (error || !data) {
    notFound();
  }

  // La policy RLS profiles_select_public autorise déjà la lecture publique de
  // toute la ligne (pré-existante, migration 20260819120000) : on restreint
  // ici au seul champ username au niveau applicatif plutôt qu'au niveau RLS.
  const { data: profile } = await supabase
    .from(PROFILES_TABLE)
    .select("username")
    .eq("id", data.user_id)
    .maybeSingle<PublicProfileRow>();
  const authorUsername = profile?.username ?? null;

  const catalogs = await loadBuilderCatalogs();
  const [build] = parseCloudSavedBuildRecords(
    [
      {
        id: data.build_id,
        name: data.name,
        selection: data.selection,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    ],
    catalogs,
  );

  if (!build) {
    notFound();
  }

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
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
            Configuration partagée
          </p>
          <h1 className="mt-2 break-words text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {build.name}
          </h1>
          {authorUsername ? (
            <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
              Par {authorUsername}
            </p>
          ) : null}
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            Vue en lecture seule. Ouvre le Builder pour créer et sauvegarder
            ta propre configuration.
          </p>
          {data.description ? (
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--byfpv-text)]">
              {data.description}
            </p>
          ) : null}
          {data.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL Supabase Storage dynamique, hors domaines connus de next/image
            <img
              src={data.photo_url}
              alt={build.name}
              className="mt-4 max-h-96 w-full max-w-2xl rounded-lg border border-[var(--byfpv-border)] object-cover"
            />
          ) : null}
        </header>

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
      </section>
    </main>
  );
}
