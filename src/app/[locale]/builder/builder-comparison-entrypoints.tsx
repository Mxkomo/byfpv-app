"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../../i18n/navigation";
import { isBuilderComponentRouteSlug } from "../../../features/builder/builder-component-routes";
import {
  getCatalogComponentForRoute,
} from "./builder-selection-adapters";
import {
  useBuilderComparisonSelection,
  type BuilderComparisonNotice,
} from "./builder-comparison-selection-provider";
import type {
  BuilderComparisonProduct,
  BuilderComparisonSelectionV1,
} from "./builder-comparison-selection";

function toCamelCase(kebabCase: string) {
  return kebabCase.replace(/-([a-z])/g, (_, letter: string) =>
    letter.toUpperCase(),
  );
}

function resolveComparisonNoticeMessage(
  notice: BuilderComparisonNotice | null,
  t: ReturnType<typeof useTranslations>,
) {
  if (!notice) {
    return "";
  }

  return t(`comparisonTray.messages.${toCamelCase(notice.code)}`, {
    brand: notice.brand ?? "",
    model: notice.model ?? "",
  });
}
import type { BuilderCatalogs } from "./load-builder-catalogs";

export function BuilderComparisonToggleButton({
  isReady,
  isSelected,
  onToggle,
  compact = false,
  iconOnly = false,
}: {
  isReady: boolean;
  isSelected: boolean;
  onToggle: () => void;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const t = useTranslations("Builder");
  const label = isSelected
    ? t("comparisonTray.toggleRemove")
    : compact
      ? t("dashboard.compare")
      : t("comparisonTray.toggleAdd");

  if (iconOnly) {
    return (
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={label}
        title={label}
        disabled={!isReady}
        onClick={onToggle}
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-base leading-none outline-none transition-colors focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-wait disabled:opacity-60 ${
          isSelected
            ? "border-[var(--byfpv-accent)] text-[var(--byfpv-accent-text)]"
            : "border-[var(--byfpv-border)] text-[var(--byfpv-muted)] hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)]"
        }`}
      >
        <span aria-hidden="true">{isSelected ? "⊖" : "⊕"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      disabled={!isReady}
      onClick={onToggle}
      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-wait disabled:opacity-60"
    >
      {isReady ? label : t("comparisonTray.loading")}
    </button>
  );
}

export function BuilderComparisonToggle({
  product,
  compact = false,
  iconOnly = false,
}: {
  product: BuilderComparisonProduct;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const { isReady, isSelected, toggleProduct } =
    useBuilderComparisonSelection();
  const selected = isSelected(product);

  return (
    <BuilderComparisonToggleButton
      isReady={isReady}
      isSelected={selected}
      compact={compact}
      iconOnly={iconOnly}
      onToggle={() => toggleProduct(product)}
    />
  );
}

function getComparisonProducts(
  selection: BuilderComparisonSelectionV1,
  catalogs: BuilderCatalogs,
  unavailableProductLabel: string,
): BuilderComparisonProduct[] {
  if (!selection.category) {
    return [];
  }
  const category = selection.category;

  const products: Array<{ slug: string; brand: string; model: string }> =
    category === "fc-esc-stack"
      ? catalogs.fcEscStacks
      : isBuilderComponentRouteSlug(category)
        ? getCatalogComponentForRoute(category, catalogs)
        : [];

  return selection.componentSlugs.map((slug) => {
    const product = products.find((candidate) => candidate.slug === slug);

    return product
      ? {
          category,
          slug: product.slug,
          brand: product.brand,
          model: product.model,
        }
      : {
          category,
          slug,
          brand: unavailableProductLabel,
          model: slug,
        };
  });
}

export function BuilderComparisonTrayContent({
  isReady,
  selection,
  products,
  comparisonPath,
  lastMessage,
  onRemove,
  onClear,
}: {
  isReady: boolean;
  selection: BuilderComparisonSelectionV1;
  products: BuilderComparisonProduct[];
  comparisonPath: string;
  lastMessage: string;
  onRemove: (product: BuilderComparisonProduct) => void;
  onClear: () => void;
}) {
  const t = useTranslations("Builder");

  if (!isReady) {
    return (
      <aside className="mx-auto mt-6 w-full max-w-7xl px-5 pb-6 sm:px-8">
        <div className="rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4">
          <p role="status" className="text-sm text-[var(--byfpv-muted)]">
            {t("comparisonTray.loading")}
          </p>
        </div>
      </aside>
    );
  }

  if (selection.componentSlugs.length === 0) {
    return lastMessage ? (
      <aside className="mx-auto mt-6 w-full max-w-7xl px-5 pb-6 sm:px-8">
        <p
          aria-live="polite"
          className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 text-sm text-[var(--byfpv-muted)]"
        >
          {lastMessage}
        </p>
      </aside>
    ) : (
      <p aria-live="polite" className="sr-only">
        {t("comparisonTray.emptyState")}
      </p>
    );
  }

  const categoryLabel = selection.category
    ? t(`categories.${selection.category}`)
    : t("unknownCategory");
  const canCompare = selection.componentSlugs.length >= 2;

  return (
    <aside
      aria-label={t("comparisonTray.ariaLabel")}
      className="mx-auto mt-6 w-full max-w-7xl px-5 pb-6 sm:px-8"
    >
      <div className="rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 shadow-lg sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h2 className="text-lg font-bold text-[var(--byfpv-text)]">
                {t("comparisonTray.title")}
              </h2>
              <span className="rounded-full bg-[var(--byfpv-surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--byfpv-accent-text)]">
                {selection.componentSlugs.length} / 4
              </span>
            </div>
            <p className="mt-1 text-sm text-[var(--byfpv-muted)]">
              {categoryLabel}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={onClear}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-border)] px-4 text-sm font-semibold text-[var(--byfpv-text)] hover:border-[var(--byfpv-danger)]"
            >
              {t("comparisonTray.clear")}
            </button>
            {canCompare ? (
              <Link
                href={comparisonPath}
                className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-4 text-sm"
              >
                {t("dashboard.compare")}
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="byfpv-accent-button inline-flex min-h-11 cursor-not-allowed items-center justify-center px-4 text-sm opacity-50"
              >
                {t("dashboard.compare")}
              </button>
            )}
          </div>
        </div>

        <ul className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          {products.map((product) => (
            <li
              key={`${product.category}:${product.slug}`}
              className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-[var(--byfpv-surface-raised)] p-3"
            >
              <span className="min-w-0 text-sm">
                <span className="block truncate font-semibold text-[var(--byfpv-text)]">
                  {product.brand}
                </span>
                <span className="block truncate text-[var(--byfpv-muted)]">
                  {product.model}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onRemove(product)}
                aria-label={t("comparisonTray.removeAriaLabel", {
                  brand: product.brand,
                  model: product.model,
                })}
                className="min-h-11 shrink-0 rounded-lg border border-[var(--byfpv-border)] px-3 text-xs font-semibold text-[var(--byfpv-muted)] hover:border-[var(--byfpv-danger)] hover:text-[var(--byfpv-danger)]"
              >
                {t("comparisonTray.remove")}
              </button>
            </li>
          ))}
        </ul>

        <p aria-live="polite" className="mt-3 text-sm text-[var(--byfpv-muted)]">
          {lastMessage}
        </p>
      </div>
    </aside>
  );
}

export function BuilderComparisonTray({
  catalogs,
}: {
  catalogs: BuilderCatalogs;
}) {
  const t = useTranslations("Builder");
  const {
    selection,
    isReady,
    comparisonPath,
    lastNotice,
    removeProduct,
    clearSelection,
  } = useBuilderComparisonSelection();

  return (
    <BuilderComparisonTrayContent
      isReady={isReady}
      selection={selection}
      products={getComparisonProducts(
        selection,
        catalogs,
        t("comparisonTray.unavailableProduct"),
      )}
      comparisonPath={comparisonPath}
      lastMessage={resolveComparisonNoticeMessage(lastNotice, t)}
      onRemove={removeProduct}
      onClear={clearSelection}
    />
  );
}
