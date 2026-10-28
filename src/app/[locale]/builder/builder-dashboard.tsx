"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "../../../i18n/navigation";
import type { BuilderPublicMarketOffer } from "../../../features/builder/builder-public-market-offer";
import { formatNullableComponentPrice } from "../../../features/builder/format-component-price";
import {
  getBuilderDashboardResultCardState,
  getBuilderDashboardSlotStates,
  getBuilderSelectionProgress,
  type BuilderDashboardResultCardState,
  type BuilderDashboardSlotMessage,
  type BuilderDashboardSlotState,
} from "./builder-dashboard-state";
import { useBuilderSelection } from "./builder-selection-provider";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { useSanitizedBuilderSelection } from "./use-sanitized-builder-selection";
import type { CompatTranslator } from "../../../features/compatibility/resolve-compatibility-message";

/** Building the slot list and the result card combines the sanitized
 * selection with the current catalog's compatibility rules and runs
 * directly in the render body — same failure mode as
 * `sanitizeBuilderSelectionIds` (use-sanitized-builder-selection.ts),
 * one step further down the pipeline. Left unguarded, any exception here
 * crashed the whole route to Next's generic error boundary even though
 * the selection itself had already been sanitized successfully. */
export function getBuilderDashboardStateSafely({
  selection,
  catalogs,
  marketOffers,
  t,
}: {
  selection: Parameters<typeof getBuilderDashboardSlotStates>[0]["selection"];
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  t: CompatTranslator;
}):
  | {
      slotStates: BuilderDashboardSlotState[];
      resultCard: BuilderDashboardResultCardState;
      hadError: false;
    }
  | { slotStates: null; resultCard: null; hadError: true } {
  try {
    return {
      slotStates: getBuilderDashboardSlotStates({ selection, catalogs, marketOffers }),
      resultCard: getBuilderDashboardResultCardState({ selection, catalogs, marketOffers, t }),
      hadError: false,
    };
  } catch (error) {
    console.error(
      "Échec du calcul de l'état du tableau de bord du builder :",
      error,
    );
    return { slotStates: null, resultCard: null, hadError: true };
  }
}

function resolveSlotMessageText(
  message: BuilderDashboardSlotMessage | null,
  t: ReturnType<typeof useTranslations>,
) {
  if (!message) {
    return null;
  }

  switch (message.kind) {
    case "missingPrerequisite":
      return t("prerequisites.selectFirst", {
        target: t(`prerequisites.targets.${message.target}`),
      });
    case "stackProvidesElectronics":
      return t("dashboard.messages.stackProvidesElectronics");
    case "standaloneElectronicsSelected":
      return t("dashboard.messages.standaloneElectronicsSelected");
    case "stackSelectedRemoveToSeparate":
      return t("dashboard.messages.stackSelectedRemoveToSeparate");
    case "digitalVtxSystemProvidesVideo":
      return t("dashboard.messages.digitalVtxSystemProvidesVideo");
    case "digitalVtxSystemProvidesCamera":
      return t("dashboard.messages.digitalVtxSystemProvidesCamera");
    case "standaloneVideoComponentsSelected":
      return t("dashboard.messages.standaloneVideoComponentsSelected");
    case "digitalVtxSystemSelectedRemoveToSeparate":
      return t("dashboard.messages.digitalVtxSystemSelectedRemoveToSeparate");
    case "aioProvidesComponent":
      return t("dashboard.messages.aioProvidesComponent");
    case "videoTransmitterProvidesCamera":
      return t("dashboard.messages.videoTransmitterProvidesCamera");
  }
}

export function BuilderDashboard({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = useTranslations("Builder");
  const tCommon = useTranslations("Common");
  const tRoot = useTranslations();
  const locale = useLocale();
  const { resetSelection } = useBuilderSelection();
  const { selection, isReady, wasReset } = useSanitizedBuilderSelection(catalogs);
  const [dashboardStateWasReset, setDashboardStateWasReset] = useState(false);
  const { slotStates, resultCard, hadError } = getBuilderDashboardStateSafely({
    selection,
    catalogs,
    marketOffers,
    t: tRoot,
  });

  // Same render-time escape hatch as use-sanitized-builder-selection.ts:
  // `dashboardStateWasReset` must persist once set even after
  // `resetSelection()` clears `hadError` on the next render.
  if (hadError && !dashboardStateWasReset) {
    setDashboardStateWasReset(true);
  }

  useEffect(() => {
    if (hadError) {
      resetSelection();
    }
  }, [hadError, resetSelection]);

  if (!isReady) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="byfpv-builder-container flex flex-col gap-8">
          <header className="max-w-3xl">
            <p className="mb-4 text-sm font-semibold uppercase text-[var(--byfpv-muted)]">
              {tCommon("fpvConfiguratorKicker")}
            </p>
            <h1 className="text-[34px] font-bold tracking-normal text-[var(--byfpv-text)]">
              {t("dashboard.notReadyTitle")}
            </h1>
            <p
              aria-live="polite"
              className="byfpv-builder-panel mt-6 p-5 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]"
            >
              {t("dashboard.restoring")}
            </p>
          </header>
        </section>
      </main>
    );
  }

  if (hadError || !slotStates || !resultCard) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="byfpv-builder-container flex flex-col gap-8">
          <header className="max-w-3xl">
            <h1 className="text-[30px] font-bold leading-tight tracking-normal text-[var(--byfpv-text)] sm:text-[34px]">
              {t("dashboard.title")}
            </h1>
            <p
              role="alert"
              className="byfpv-builder-panel mt-6 p-5 text-sm font-semibold leading-6 text-[var(--byfpv-danger)]"
            >
              {t("dashboard.selectionResetNotice")}
            </p>
          </header>
        </section>
      </main>
    );
  }

  const progress = getBuilderSelectionProgress(selection, catalogs);

  const handleReset = () => {
    if (window.confirm(t("dashboard.resetConfirm"))) {
      resetSelection();
    }
  };

  return (
    <main
      className="byfpv-builder-page px-5 py-8 sm:px-8"
      data-testid="byfpv-configurator-shell"
    >
      <section className="byfpv-builder-container grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <header className="max-w-3xl">
            <h1 className="text-[30px] font-bold leading-tight tracking-normal text-[var(--byfpv-text)] sm:text-[34px]">
              {t("dashboard.title")}
            </h1>
            <p className="mt-2 text-base leading-7 text-[var(--byfpv-muted)]">
              {t("dashboard.subtitle")}
            </p>
          </header>

          {wasReset || dashboardStateWasReset ? (
            <p
              role="alert"
              className="byfpv-builder-panel mt-6 max-w-3xl p-4 text-sm font-semibold leading-6 text-[var(--byfpv-danger)]"
            >
              {t("dashboard.selectionResetNotice")}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)]"
            >
              {t("dashboard.reset")}
            </button>
            <Link
              href="/builder/catalog"
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-muted)] hover:text-[var(--byfpv-text)]"
            >
              {t("dashboard.catalog")}
            </Link>
            <Link
              href="/builder/compare"
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-muted)] hover:text-[var(--byfpv-text)]"
            >
              {t("dashboard.compare")}
            </Link>
          </div>

          <div className="mt-6 grid gap-4">
          {slotStates.map((slot) => {
            const messageText = resolveSlotMessageText(slot.message, t);
            const actionLabelText = t(`dashboard.action.${slot.actionLabel}`);
            // The electronics step takes a two-board stack or a whoop AIO.
            const categoryTitle =
              slot.category.slug === "fc-esc-stack"
                ? t("dashboard.electronicsSlotTitle")
                : t(`categories.${slot.category.slug}`);

            const rowContent = (
              <>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--byfpv-surface-raised)] text-xs font-bold text-[var(--byfpv-accent-text)]">
                  {String(slot.category.position).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[15px] font-semibold text-[var(--byfpv-text)]">
                    {categoryTitle}
                  </h2>
                  <p className="mt-1 truncate text-[13px] text-[var(--byfpv-muted)]">
                    {slot.value ?? messageText ?? t("dashboard.chooseComponent")}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-2 text-xs font-semibold ${
                    slot.status === "selected"
                      ? "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-success)]"
                      : slot.status === "disabled"
                        ? "bg-[var(--byfpv-bg)] text-[var(--byfpv-muted)] opacity-60"
                        : "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-accent-text)]"
                  }`}
                >
                  {slot.status === "toSelect"
                    ? slot.required
                      ? t("dashboard.status.required")
                      : t("dashboard.status.optional")
                    : t(`dashboard.status.${slot.status}`)}
                </span>
                <span
                  aria-hidden="true"
                  className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-2xl text-[var(--byfpv-muted)] ${
                    slot.href ? "" : "opacity-30"
                  }`}
                >
                  {slot.href ? "›" : "—"}
                </span>
              </>
            );

            return slot.href ? (
              <Link
                key={slot.category.slug}
                href={slot.href}
                aria-label={t("dashboard.slotActionAriaLabel", {
                  action: actionLabelText,
                  title: categoryTitle,
                })}
                className="byfpv-builder-card group flex min-h-[84px] min-w-0 cursor-pointer items-center gap-4 p-[18px] transition-colors"
              >
                {rowContent}
              </Link>
            ) : (
              <article
                key={slot.category.slug}
                className="byfpv-builder-card group flex min-h-[84px] min-w-0 items-center gap-4 p-[18px] transition-colors"
              >
                {rowContent}
              </article>
            );
          })}
          </div>
        </div>

        <aside className="byfpv-builder-panel p-[22px] lg:sticky lg:top-6">
          <h2 className="text-[21px] font-bold text-[var(--byfpv-text)]">
            {t("dashboard.summary.title")}
          </h2>
          <div className="mt-5 flex items-center gap-2.5 rounded-xl bg-[var(--byfpv-surface-raised)] p-3 text-[13px] font-semibold">
            <span
              className={`size-2 rounded-full ${
                resultCard.status === "compatible"
                  ? "bg-[var(--byfpv-success)]"
                  : resultCard.status === "incompatible"
                    ? "bg-[var(--byfpv-danger)]"
                    : "bg-[var(--byfpv-accent)]"
              }`}
            />
            {t(`dashboard.resultStatus.${resultCard.status}`)}
          </div>
          <dl className="mt-5 grid gap-5">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[13px] text-[var(--byfpv-muted)]">{t("dashboard.summary.estimatedPrice")}</dt>
              <dd className="text-[15px] font-semibold">
                {formatNullableComponentPrice(
                  resultCard.priceCents,
                  tRoot("SpecValue.unknownPrice"),
                  locale,
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[13px] text-[var(--byfpv-muted)]">{t("dashboard.summary.totalWeight")}</dt>
              <dd className="text-[15px] font-semibold">{resultCard.weightLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[13px] text-[var(--byfpv-muted)]">{t("dashboard.summary.completedSteps")}</dt>
              <dd className="text-[15px] font-semibold">{progress.selectedCount} / {progress.totalCount}</dd>
            </div>
          </dl>
          <div className="my-5 h-px bg-[var(--byfpv-border)]" />
          <p className="text-sm font-semibold text-[var(--byfpv-text)]">
            {resultCard.status === "incomplete"
              ? t("dashboard.summary.incompleteTitle")
              : t(`dashboard.resultStatus.${resultCard.status}`)}
          </p>
          {resultCard.status === "incomplete" ? (
            <p className="mt-2 text-[13px] leading-6 text-[var(--byfpv-muted)]">
              {t("dashboard.summary.remainingComponents", {
                count: resultCard.missingComponentCount,
              })}
            </p>
          ) : null}
          <Link
            href={resultCard.href}
            className="byfpv-accent-button mt-5 inline-flex min-h-12 w-full items-center justify-center px-4 py-3.5 text-sm"
          >
            {t("dashboard.summary.viewResult")}
          </Link>
        </aside>
      </section>
    </main>
  );
}
