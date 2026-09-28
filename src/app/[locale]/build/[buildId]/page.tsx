import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { loadSharedBuildShare } from "../../../share-card/share-card-data";
import {
  buildShareMetadata,
  truncateShareDescription,
} from "../../../share-card/share-metadata";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderCatalogs } from "../../builder/load-builder-catalogs";
import { parseCloudSavedBuildRecords } from "../../builder/saved-builder-configurations-cloud-merge";
import { BuildConfigDisplay } from "../../../build/build-config-display";
import { getLocalizedPathname } from "../../../../i18n/pathnames";
import { getLocalizedAlternates } from "../../../../i18n/alternates";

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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; buildId: string }>;
}): Promise<Metadata> {
  const { locale, buildId } = await params;
  const [build, t, tSite] = await Promise.all([
    loadSharedBuildShare(buildId),
    getTranslations({ locale, namespace: "ShareCard" }),
    getTranslations({ locale, namespace: "SiteMeta" }),
  ]);

  if (!build) {
    return { title: "ByFPV" };
  }

  return {
    title: `${build.name} — ${t("buildTitleSuffix")} | ByFPV`,
    alternates: getLocalizedAlternates(locale, `/build/${buildId}`),
    ...buildShareMetadata({
      title: build.name,
      description:
        truncateShareDescription(build.description) ??
        t("buildDescriptionFallback"),
      path: getLocalizedPathname(locale, `/build/${buildId}`),
      ogLocale: tSite("ogLocale"),
    }),
  };
}

export default async function SharedBuildRoute({
  params,
}: {
  params: Promise<{ buildId: string }>;
}) {
  const { buildId } = await params;
  const t = await getTranslations("SharedBuild");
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

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 break-words text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {build.name}
          </h1>
          {authorUsername ? (
            <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
              {t("byLine", { username: authorUsername })}
            </p>
          ) : null}
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            {t("readOnlyNotice")}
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

        <BuildConfigDisplay build={build} catalogs={catalogs} />
      </section>
    </main>
  );
}
