import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../i18n/alternates";
import { redirect } from "../../../i18n/navigation";
import { BUILDER_PRODUCT_ROUTES } from "../../../features/builder/builder-component-routes";
import { getCurrentUserProfile } from "../auth/get-current-user-profile";
import {
  loadMyComponentSuggestions,
  type ComponentSuggestionStatus,
} from "./component-suggestion-actions";
import { SuggestComponentForm } from "./suggest-component-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SuggestMeta");

  return {
    title: t("metaTitle"),
    alternates: getLocalizedAlternates(await getLocale(), "/suggest"),
  };
}

const STATUS_LABELS: Record<ComponentSuggestionStatus, string> = {
  pending: "En attente",
  reviewed: "En cours d'examen",
  added: "Ajouté au catalogue",
  rejected: "Non retenu",
};

const STATUS_BADGE_CLASSNAMES: Record<ComponentSuggestionStatus, string> = {
  pending: "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-muted)]",
  reviewed: "bg-[var(--byfpv-surface-raised)] text-amber-400",
  added: "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-success)]",
  rejected: "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-danger)]",
};

function formatSuggestionDate(value: string, locale: string) {
  return new Date(value).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function SuggestComponentPage() {
  const [profile, locale] = await Promise.all([getCurrentUserProfile(), getLocale()]);

  if (!profile) {
    redirect({ href: "/auth?reason=suggest", locale });
  }

  const suggestions = await loadMyComponentSuggestions();
  const tCategories = await getTranslations("Builder.categories");
  const categories = BUILDER_PRODUCT_ROUTES.map((route) => ({
    slug: route.slug,
    title: tCategories(route.slug),
  }));

  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
            Proposer un composant
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            Un produit AliExpress manque au catalogue ? Partage le lien, on
            l’ajoute après vérification.
          </p>
        </div>

        <SuggestComponentForm categories={categories} />

        <div>
          <h2 className="text-xl font-bold text-[var(--byfpv-text)]">
            Tes suggestions
          </h2>

          {suggestions.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--byfpv-muted)]">
              Tu n’as pas encore proposé de composant.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {suggestions.map((suggestion) => (
                <li
                  key={suggestion.id}
                  className="byfpv-builder-panel flex flex-col gap-2 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <a
                      href={suggestion.productUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="min-w-0 break-all text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline"
                    >
                      {suggestion.productUrl}
                    </a>
                    <span
                      className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${STATUS_BADGE_CLASSNAMES[suggestion.status]}`}
                    >
                      {STATUS_LABELS[suggestion.status]}
                    </span>
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
                    {categories.find((c) => c.slug === suggestion.suggestedCategory)
                      ?.title ?? suggestion.suggestedCategory}{" "}
                    · {formatSuggestionDate(suggestion.createdAt, locale)}
                  </p>
                  {suggestion.comment ? (
                    <p className="text-sm text-[var(--byfpv-muted)]">
                      {suggestion.comment}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
