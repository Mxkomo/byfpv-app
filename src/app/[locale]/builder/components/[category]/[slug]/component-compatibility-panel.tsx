"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "../../../../../../i18n/navigation";
import {
  applyBuilderSelectionChange,
} from "../../../builder-selection-adapters";
import { useBuilderSelection } from "../../../builder-selection-provider";
import {
  getBuilderComponentDetailSelectionState,
  type BuilderComponentDetail,
} from "../../../builder-component-detail";
import type { BuilderCatalogs } from "../../../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../../../use-sanitized-builder-selection";

/** Combines the sanitized selection with the current catalog's
 * compatibility rules for this one component and would otherwise run
 * directly in the panel's render body — same failure mode as
 * `sanitizeBuilderSelectionIds` (use-sanitized-builder-selection.ts), via
 * getSelectionPageState's own `if (!route) throw` for an unresolvable
 * category. Left unguarded, any exception here crashed the whole
 * component detail page — specs, offers, comparison table and all —
 * over a failure isolated to this one panel. */
export function getBuilderComponentDetailSelectionStateSafely(
  params: Parameters<typeof getBuilderComponentDetailSelectionState>[0],
) {
  try {
    return {
      state: getBuilderComponentDetailSelectionState(params),
      hadError: false as const,
    };
  } catch (error) {
    console.error(
      "Échec du calcul de la compatibilité du composant :",
      error,
    );
    return { state: null, hadError: true as const };
  }
}

export function ComponentCompatibilityPanel({
  detail,
  catalogs,
}: {
  detail: BuilderComponentDetail;
  catalogs: BuilderCatalogs;
}) {
  const t = useTranslations("Builder.detail.compatibility");
  const tRoot = useTranslations();
  const router = useRouter();
  const { setSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);

  if (!isReady) {
    return (
      <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5">
        <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
          {t("title")}
        </h2>
        <p
          aria-live="polite"
          className="mt-4 rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]"
        >
          {t("restoring")}
        </p>
      </section>
    );
  }

  const { state, hadError } = getBuilderComponentDetailSelectionStateSafely({
    detail,
    selection,
    catalogs,
    t: tRoot,
  });

  if (hadError || !state) {
    return (
      <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5">
        <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
          {t("title")}
        </h2>
        <p
          role="alert"
          className="mt-4 rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 text-sm font-semibold leading-6 text-[var(--byfpv-text)]"
        >
          {t("loadError")}
        </p>
      </section>
    );
  }
  const canSelect =
    state.option !== null &&
    state.isCompatible &&
    !state.isDisabled &&
    !state.isSelected;
  const isIncompatible = state.option !== null && !state.isCompatible;
  const isUnavailable = !state.isSelected && !canSelect && !isIncompatible;

  const handleSelect = () => {
    if (!canSelect || detail.categorySlug === "digital-vtx-system") {
      return;
    }

    setSelection(
      applyBuilderSelectionChange(
        selection,
        detail.categorySlug,
        detail.componentId,
      ),
    );
    router.push(detail.selectionRoute);
  };

  const badgeVariant: "success" | "danger" | "neutral" = state.isSelected
    ? "success"
    : canSelect
      ? "success"
      : isIncompatible
        ? "danger"
        : "neutral";
  const badgeClassName = {
    success: "bg-[var(--byfpv-surface)] text-[var(--byfpv-success)]",
    danger: "bg-[var(--byfpv-surface)] text-[var(--byfpv-danger)]",
    neutral: "bg-[var(--byfpv-surface)] text-[var(--byfpv-muted)]",
  }[badgeVariant];
  const badgeLabel = state.isSelected
    ? t("status.selected")
    : canSelect
      ? t("status.compatible")
      : isIncompatible
        ? t("status.incompatible")
        : t("status.unavailable");

  return (
    <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5">
      <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
        {t("title")}
      </h2>

      <p
        className={`mt-3 inline-flex rounded-md px-2 py-1 text-sm font-semibold ${badgeClassName}`}
      >
        {badgeLabel}
      </p>

      {state.isSelected ? (
        <p className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
          {t("alreadySelected")}
        </p>
      ) : canSelect ? (
        <p className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
          {t("canAdd")}
        </p>
      ) : isIncompatible ? (
        <p className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
          {t("incompatible")}
        </p>
      ) : isUnavailable ? (
        <p className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
          {t("unavailable")}
        </p>
      ) : null}

      {state.messages.length > 0 ? (
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
          {state.messages.map((reason) => (
            <li key={reason} className="break-words">
              {reason}
            </li>
          ))}
        </ul>
      ) : null}

      <button
        type="button"
        disabled={!canSelect}
        onClick={handleSelect}
        className="mt-5 inline-flex min-h-10 items-center justify-center rounded-md border border-transparent bg-[var(--byfpv-accent)] px-4 py-2 text-sm font-bold text-[var(--byfpv-bg)] outline-none transition-colors hover:brightness-110 focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:border-[var(--byfpv-border)] disabled:bg-[var(--byfpv-surface-raised)] disabled:text-[var(--byfpv-muted)] disabled:opacity-100"
      >
        {state.isSelected
          ? t("selectButton.selected")
          : canSelect
            ? t("selectButton.select")
            : isIncompatible
              ? t("selectButton.incompatible")
              : t("selectButton.unavailable")}
      </button>
    </section>
  );
}
