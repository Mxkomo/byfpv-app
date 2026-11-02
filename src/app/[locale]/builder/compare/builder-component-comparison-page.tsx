"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "../../../../i18n/navigation";
import { ComparatorMethodLink } from "../../../comparator-method-link";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  createBuilderPublicMarketOfferPath,
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";
import {
  BUILDER_PRODUCT_ROUTES,
  type BuilderProductRouteSlug,
} from "../../../../features/builder/builder-component-routes";
import type { CatalogFcEscStack } from "../../../../features/catalog/get-fc-esc-stacks";
import { formatBuilderWeight } from "../../../../features/builder/builder-result";
import { formatComponentPrice } from "../../../../features/builder/format-component-price";
import {
  areBuilderComponentComparisonValuesDifferent,
  createBuilderComparisonDetailPath,
  createBuilderComponentComparisonPath,
  createBuilderComponentComparisonRows,
  parseBuilderComponentComparisonQuery,
  resolveBuilderComponentComparison,
  resolveBuilderComponentComparisonEntryState,
  type BuilderComparisonDetail,
  type BuilderComponentComparisonResolution,
  type FcEscStackComparisonDetail,
} from "../builder-component-comparison";
import type { CompatTranslator } from "../../../../features/compatibility/resolve-compatibility-message";
import {
  applyBuilderSelectionChange,
  getCatalogComponentForRoute,
  getSelectionPageState,
  type BuilderCatalogComponent,
} from "../builder-selection-adapters";
import { useBuilderSelection } from "../builder-selection-provider";
import type { BuilderSelectionIds } from "../builder-battery-selection";
import type { BuilderCatalogEntryState } from "../builder-catalog-entry-state";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";
import { evaluateFcEscStackCompatibility } from "../fc-esc-stack-compatibility";
import { selectFcEscStack } from "../builder-fc-esc-stack-selection";
import { useBuilderComparisonSelection } from "../builder-comparison-selection-provider";
import { BUILDER_COMPARISON_SELECTION_VERSION } from "../builder-comparison-selection";
import {
  createFcEscStackComparisonRows,
  getAvailableFcEscStackComparisonCandidates,
} from "./fc-esc-stack-comparison";

type ComparisonCatalogProduct = Pick<
  CatalogFcEscStack | BuilderCatalogComponent,
  "id" | "slug" | "brand" | "model" | "priceCents"
>;

export type ComparisonEntryState = Pick<
  BuilderCatalogEntryState,
  "isSelected" | "canSelect" | "isIncompatible" | "isUnavailable" | "messages"
> & {
  entry: { detailPath: string };
  statusLabel?: string;
};

function getPriceLabel(
  priceCents: number | null,
  t: CompatTranslator,
  locale: string,
) {
  return priceCents === null
    ? t("Builder.filters.unknownValue")
    : formatComponentPrice(priceCents, locale);
}

function getWeightLabel(weightGrams: number | null, t: CompatTranslator) {
  return weightGrams === null
    ? t("Builder.filters.unknownValue")
    : formatBuilderWeight(weightGrams);
}

function getStatusLabel(state: ComparisonEntryState, t: CompatTranslator) {
  if (state.isSelected) {
    return t("Builder.detail.compatibility.status.selected");
  }

  if (state.statusLabel) {
    return state.statusLabel;
  }

  if (state.canSelect) {
    return t("Builder.detail.compatibility.status.compatible");
  }

  if (state.isIncompatible) {
    return t("Builder.detail.compatibility.status.incompatible");
  }

  return t("Builder.detail.compatibility.status.unavailable");
}

function getButtonLabel(state: ComparisonEntryState, t: CompatTranslator) {
  if (state.isSelected) {
    return t("Builder.detail.compatibility.selectButton.selected");
  }

  if (state.canSelect) {
    return t("Builder.detail.compatibility.selectButton.select");
  }

  if (state.isIncompatible) {
    return t("Builder.detail.compatibility.selectButton.incompatible");
  }

  return t("Builder.detail.compatibility.selectButton.unavailable");
}

function ComponentImage({
  detail,
  t,
}: {
  detail: BuilderComparisonDetail;
  t: CompatTranslator;
}) {
  const alt = t("Common.componentImageAlt", {
    brand: detail.brand,
    model: detail.model,
  });
  const comingSoon = t("CatalogComponentCard.imageComingSoon");

  return (
    <div
      className="flex aspect-[16/9] items-center justify-center rounded-t-md bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
      role={detail.imageUrl ? "img" : undefined}
      aria-label={detail.imageUrl ? alt : comingSoon}
      style={
        detail.imageUrl ? { backgroundImage: `url(${detail.imageUrl})` } : {}
      }
    >
      {detail.imageUrl ? <span className="sr-only">{alt}</span> : comingSoon}
    </div>
  );
}

function ComparisonSelector({
  catalogs,
  resolution,
}: {
  catalogs: BuilderCatalogs;
  resolution: BuilderComponentComparisonResolution;
}) {
  const tCategories = useTranslations("Builder.categories");
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [category, setCategory] = useState<BuilderProductRouteSlug | "">(
    resolution.category ?? "",
  );
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(
    resolution.details.map((detail) => detail.componentSlug),
  );
  const components: ComparisonCatalogProduct[] =
    category === "fc-esc-stack"
      ? getAvailableFcEscStackComparisonCandidates(catalogs.fcEscStacks)
      : category
        ? getCatalogComponentForRoute(category, catalogs)
        : [];

  const toggleComponent = (component: ComparisonCatalogProduct) => {
    setSelectedSlugs((current) => {
      if (current.includes(component.slug)) {
        return current.filter((slug) => slug !== component.slug);
      }

      return current.length >= 4 ? current : [...current, component.slug];
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    router.replace(
      createBuilderComponentComparisonPath({
        category: category === "" ? null : category,
        componentSlugs: selectedSlugs,
      }),
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5"
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <div className="min-w-0">
          <label
            htmlFor="builder-comparison-category"
            className="text-sm font-semibold text-[var(--byfpv-muted)]"
          >
            {t("Builder.compare.category")}
          </label>
          <select
            id="builder-comparison-category"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value as BuilderProductRouteSlug | "");
              setSelectedSlugs([]);
            }}
            className="mt-2 min-h-12 w-full rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            <option value="">
              {t("Builder.compare.selectCategoryPlaceholder")}
            </option>
            {BUILDER_PRODUCT_ROUTES.map((route) => (
              <option key={route.slug} value={route.slug}>
                {tCategories(route.slug)}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="min-w-0">
          <legend className="text-sm font-semibold text-[var(--byfpv-muted)]">
            {t("Builder.compare.componentsLegend")}
          </legend>
          <p
            aria-live="polite"
            className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]"
          >
            {t("Builder.compare.selectedCount", {
              count: selectedSlugs.length,
            })}
          </p>
          {category ? (
            components.length > 0 ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {components.map((component) => {
                  const isChecked = selectedSlugs.includes(component.slug);
                  const stack =
                    category === "fc-esc-stack"
                      ? catalogs.fcEscStacks.find(
                          (candidate) => candidate.id === component.id,
                        )
                      : undefined;

                  return (
                    <label
                      key={component.id}
                      className="flex min-w-0 items-start gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-3 text-sm leading-6 text-[var(--byfpv-text)]"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!isChecked && selectedSlugs.length >= 4}
                        onChange={() => toggleComponent(component)}
                        className="byfpv-checkbox mt-1"
                      />
                      <span className="min-w-0 break-words">
                        <span className="font-semibold">{component.brand}</span>{" "}
                        {component.model}
                        {stack ? (
                          <span className="mt-1 block text-xs text-[var(--byfpv-muted)]">
                            {stack.mountPatternMm} · {stack.totalWeightGrams} g
                            · {getPriceLabel(stack.priceCents, t, locale)} ·{" "}
                            {t("Builder.compare.stackAvailable")}
                          </span>
                        ) : null}
                        <span className="mt-1 block text-xs font-semibold">
                          {isChecked
                            ? t("Builder.compare.remove")
                            : t("Builder.compare.addToComparison")}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm text-[var(--byfpv-muted)]">
                {category === "fc-esc-stack"
                  ? t("Builder.compare.noStackAvailable")
                  : t("Builder.compare.noComponentAvailable")}
              </p>
            )
          ) : (
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
              {t("Builder.compare.chooseCategoryPrompt")}
            </p>
          )}
        </fieldset>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={selectedSlugs.length < 2}
          className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("Builder.compare.submitCompare")}
        </button>
        <Link
          href="/builder/compare"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
        >
          {t("Builder.compare.resetComparison")}
        </Link>
      </div>
    </form>
  );
}

export function ComparedComponentCard({
  detail,
  state,
  onSelect,
  onRemove,
  offer,
}: {
  detail: BuilderComparisonDetail;
  state: ComparisonEntryState;
  onSelect: (detail: BuilderComparisonDetail) => void;
  onRemove: (detail: BuilderComparisonDetail) => void;
  offer: BuilderPublicMarketOffer | null;
}) {
  const tCategories = useTranslations("Builder.categories");
  const t = useTranslations();
  const locale = useLocale();
  const offerPath = createBuilderPublicMarketOfferPath(offer);
  const displayCategorySlug =
    "displayCategorySlug" in detail
      ? detail.displayCategorySlug
      : detail.categorySlug;

  return (
    <article className="min-w-0 overflow-hidden rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] shadow-sm">
      <ComponentImage detail={detail} t={t} />
      <div className="flex flex-col gap-4 p-5">
        <header className="min-w-0">
          <p className="text-sm font-semibold text-[var(--byfpv-accent-text)]">
            {tCategories(displayCategorySlug)}
          </p>
          <h2 className="mt-1 break-words text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {detail.brand} {detail.model}
          </h2>
          {detail.description ? (
            <p className="mt-3 break-words text-sm leading-6 text-[var(--byfpv-muted)]">
              {detail.description}
            </p>
          ) : null}
        </header>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="font-medium text-[var(--byfpv-muted)]">
              {t("Builder.compare.price")}
            </dt>
            <dd className="mt-1 break-words font-semibold text-[var(--byfpv-text)]">
              {getPriceLabel(detail.priceCents, t, locale)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-medium text-[var(--byfpv-muted)]">
              {detail.categorySlug === "fc-esc-stack"
                ? t("Builder.compare.totalWeight")
                : t("Builder.compare.unitWeight")}
            </dt>
            <dd className="mt-1 break-words font-semibold text-[var(--byfpv-text)]">
              {getWeightLabel(detail.weightGrams, t)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-medium text-[var(--byfpv-muted)]">
              {t("Builder.compare.statusLabel")}
            </dt>
            <dd className="mt-1 break-words font-semibold text-[var(--byfpv-text)]">
              {getStatusLabel(state, t)}
            </dd>
          </div>
        </dl>

        {state.messages.length > 0 ? (
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
            {state.messages.map((message) => (
              <li key={message} className="break-words">
                {message}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={!state.canSelect}
            aria-pressed={state.isSelected}
            onClick={() => onSelect(detail)}
            className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {getButtonLabel(state, t)}
          </button>
          <button
            type="button"
            onClick={() => onRemove(detail)}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            {t("Builder.compare.remove")}
          </button>
          <Link
            href={state.entry.detailPath}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            {t("CatalogComponentCard.viewDetails")}
          </Link>
        </div>
        {offer?.scope === "listing" ? (
          <p className="text-sm leading-6 text-[var(--byfpv-muted)]">
            {t("Builder.compare.listingPriceNotice", {
              price:
                offer.priceCents === null
                  ? t("Builder.filters.unknownValue")
                  : formatComponentPrice(offer.priceCents, locale),
            })}
          </p>
        ) : null}
        {offerPath ? (
          // Native <a>, not next-intl's Link: /out/offer/[offerId] lives
          // outside [locale] and must never get an /en prefix (see
          // UNLOCALIZED_PATH_PREFIXES in proxy.ts).
          <a
            href={offerPath}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-4 py-2 text-sm"
          >
            {t("Builder.detail.offer.viewOffer")}
          </a>
        ) : (
          <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
            {t("Builder.compare.noOffer")}
          </p>
        )}
      </div>
    </article>
  );
}

export function ComparisonTable({
  details,
}: {
  details: BuilderComparisonDetail[];
}) {
  const t = useTranslations();
  const locale = useLocale();
  const stackDetails = details.filter(
    (detail): detail is FcEscStackComparisonDetail =>
      detail.categorySlug === "fc-esc-stack",
  );
  const rows =
    stackDetails.length === details.length
      ? createFcEscStackComparisonRows(stackDetails, t, locale)
      : [
          {
            key: "price",
            label: t("Builder.compare.price"),
            values: details.map((detail) =>
              getPriceLabel(detail.priceCents, t, locale),
            ),
            isDifferent: areBuilderComponentComparisonValuesDifferent(
              details.map((detail) => detail.priceCents),
            ),
          },
          {
            key: "weight",
            label: t("Builder.compare.unitWeight"),
            values: details.map((detail) =>
              getWeightLabel(detail.weightGrams, t),
            ),
            isDifferent: areBuilderComponentComparisonValuesDifferent(
              details.map((detail) => detail.weightGrams),
            ),
          },
          ...createBuilderComponentComparisonRows(details, t),
        ];

  return (
    <section className="rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5">
      <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
        {t("Builder.compare.technicalComparisonTitle")}
      </h2>
      <div
        className="mt-5 overflow-x-auto rounded-xl border border-[var(--byfpv-border)]"
        aria-label={t("Builder.compare.scrollableTableAriaLabel")}
      >
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <caption className="sr-only">
            {t("Builder.compare.tableCaption")}
          </caption>
          <thead>
            <tr className="sticky top-0 border-b border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)]">
              <th
                scope="col"
                className="sticky left-0 z-10 bg-[var(--byfpv-surface-raised)] p-3 font-semibold text-[var(--byfpv-muted)]"
              >
                {t("Builder.compare.characteristicHeader")}
              </th>
              {details.map((detail) => (
                <th
                  key={detail.componentId}
                  scope="col"
                  className="min-w-52 p-3 font-semibold text-[var(--byfpv-text)]"
                >
                  {detail.brand} {detail.model}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.key}
                className={`border-b border-[var(--byfpv-border)] last:border-0 ${
                  row.isDifferent
                    ? "bg-[color-mix(in_srgb,var(--byfpv-accent)_5%,transparent)]"
                    : ""
                }`}
              >
                <th
                  scope="row"
                  className="sticky left-0 bg-[var(--byfpv-surface)] p-3 font-medium text-[var(--byfpv-muted)]"
                >
                  <span className="break-words">{row.label}</span>
                  {row.isDifferent ? (
                    <span className="mt-1 block text-xs font-semibold text-[var(--byfpv-accent-text)]">
                      {t("Builder.compare.differenceLabel")}
                    </span>
                  ) : null}
                </th>
                {row.values.map((value, index) => (
                  <td
                    key={`${row.key}-${details[index]?.componentId ?? index}`}
                    className="p-3 text-[var(--byfpv-text)]"
                  >
                    <span className="break-words">
                      {value ?? t("Builder.filters.unknownValue")}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function getStateByComponentId({
  details,
  category,
  selection,
  catalogs,
  t,
}: {
  details: BuilderComparisonDetail[];
  category: BuilderProductRouteSlug | null;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  t: CompatTranslator;
}) {
  if (!category) {
    return new Map<string, BuilderCatalogEntryState>();
  }

  if (category === "fc-esc-stack") {
    return new Map(
      details
        .filter(
          (detail): detail is FcEscStackComparisonDetail =>
            detail.categorySlug === "fc-esc-stack",
        )
        .map((detail) => {
          const stack = catalogs.fcEscStacks.find(
            (candidate) => candidate.id === detail.id,
          );
          const compatibility = stack
            ? evaluateFcEscStackCompatibility({
                stack,
                selection,
                catalogs,
                t,
              })
            : null;
          const isSelected = selection.fcEscStackId === detail.id;
          const hasStandaloneElectronics =
            selection.escId !== "" || selection.flightControllerId !== "";
          const isIncompatible = compatibility?.status === "incompatible";
          const isUnavailable = !stack;
          const canSelect =
            !isSelected &&
            !hasStandaloneElectronics &&
            !isUnavailable &&
            !isIncompatible;
          const messages = [
            ...(hasStandaloneElectronics
              ? [t("Builder.compare.removeElectronicsMessage")]
              : []),
            ...(compatibility?.messages ?? [
              t("Builder.compare.stackNoLongerAvailable"),
            ]),
          ];
          const state: ComparisonEntryState = {
            entry: {
              detailPath:
                createBuilderComparisonDetailPath(detail) ??
                "/builder/select/fc-esc-stack",
            },
            isSelected,
            canSelect,
            isIncompatible: Boolean(isIncompatible),
            isUnavailable,
            messages,
            statusLabel: isUnavailable
              ? t("Builder.detail.compatibility.status.unavailable")
              : compatibility?.status === "compatible"
                ? t("Builder.detail.compatibility.status.compatible")
                : compatibility?.status === "incompatible"
                  ? t("Builder.detail.compatibility.status.incompatible")
                  : t("Builder.compare.needsReviewStatus"),
          };

          return [detail.componentId, state] as const;
        }),
    );
  }

  const pageState = getSelectionPageState({
    slug: category,
    selection,
    catalogs,
    t,
  });

  return new Map(
    details
      .filter(
        (
          detail,
        ): detail is Exclude<
          BuilderComparisonDetail,
          FcEscStackComparisonDetail
        > => detail.categorySlug !== "fc-esc-stack",
      )
      .map((detail) => [
        detail.componentId,
        resolveBuilderComponentComparisonEntryState(detail, pageState),
      ]),
  );
}

/** Combines the compared components/stacks with the current selection and
 * catalog's compatibility rules (evaluateFcEscStackCompatibility for a
 * stack comparison, getSelectionPageState otherwise) and would otherwise
 * run directly in a useMemo callback — same failure mode as
 * `sanitizeBuilderSelectionIds` (use-sanitized-builder-selection.ts). Left
 * unguarded, any exception here crashed the whole comparison page; this is
 * one bulk computation for the whole comparison (not a per-card `.map()`
 * like the saved builds / FC+ESC stack list pages), so it falls back
 * page-wide, like the catalog page's own fix. */
export function getStateByComponentIdSafely(
  params: Parameters<typeof getStateByComponentId>[0],
):
  | { stateByComponentId: ReturnType<typeof getStateByComponentId>; hadError: false }
  | { stateByComponentId: null; hadError: true } {
  try {
    return { stateByComponentId: getStateByComponentId(params), hadError: false };
  } catch (error) {
    console.error(
      "Échec du calcul des états de comparaison du builder :",
      error,
    );
    return { stateByComponentId: null, hadError: true };
  }
}

export function BuilderComponentComparisonPage({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSelection, resetSelection } = useBuilderSelection();
  const {
    isReady: isComparisonSelectionReady,
    replaceSelection: replacePersistedComparisonSelection,
  } = useBuilderComparisonSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const selectionRef = useRef(selection);
  const [selectionMessage, setSelectionMessage] = useState("");
  const parsedQuery = useMemo(
    () =>
      parseBuilderComponentComparisonQuery(
        new URLSearchParams(searchParams.toString()),
      ),
    [searchParams],
  );
  const resolution = useMemo(
    () =>
      resolveBuilderComponentComparison(parsedQuery.query, catalogs, t, locale),
    [catalogs, parsedQuery.query, t, locale],
  );
  const { stateByComponentId, hadError: hadComparisonStateError } = useMemo(
    () =>
      isReady
        ? getStateByComponentIdSafely({
            details: resolution.details,
            category: resolution.category,
            selection,
            catalogs,
            t,
          })
        : { stateByComponentId: new Map<string, BuilderCatalogEntryState>(), hadError: false as const },
    [catalogs, isReady, resolution.category, resolution.details, selection, t],
  );

  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  useEffect(() => {
    if (
      parsedQuery.isInvalid ||
      resolution.isInvalid ||
      !isComparisonSelectionReady ||
      !resolution.category ||
      resolution.details.length === 0
    ) {
      return;
    }

    replacePersistedComparisonSelection({
      version: BUILDER_COMPARISON_SELECTION_VERSION,
      category: resolution.category,
      componentSlugs: resolution.details.map((detail) => detail.componentSlug),
    });
  }, [
    parsedQuery.isInvalid,
    isComparisonSelectionReady,
    replacePersistedComparisonSelection,
    resolution.category,
    resolution.details,
    resolution.isInvalid,
  ]);

  const handleSelect = (detail: BuilderComparisonDetail) => {
    const currentSelection = selectionRef.current;

    if (detail.categorySlug === "fc-esc-stack") {
      const currentState = stateByComponentId?.get(detail.componentId);

      if (!currentState?.canSelect) {
        return;
      }

      const nextSelection = selectFcEscStack(
        currentSelection,
        detail.componentId,
      );
      selectionRef.current = nextSelection;
      setSelection(nextSelection);
      setSelectionMessage(t("Builder.compare.stackSelectedMessage"));
      return;
    }

    if (detail.categorySlug === "digital-vtx-system") {
      // Never reached in practice — comparison queries are scoped to
      // BuilderProductRouteSlug, which excludes digital-vtx-system (no
      // builder selection slot; see SelectableComponentRouteSlug).
      return;
    }

    let pageState;

    try {
      pageState = getSelectionPageState({
        slug: detail.categorySlug,
        selection: currentSelection,
        catalogs,
        t,
      });
    } catch (error) {
      console.error(
        "Échec du calcul de la sélection de comparaison du builder :",
        error,
      );
      return;
    }

    const currentState = resolveBuilderComponentComparisonEntryState(
      detail,
      pageState,
    );

    if (!currentState.canSelect) {
      return;
    }

    const nextSelection = applyBuilderSelectionChange(
      currentSelection,
      detail.categorySlug,
      detail.componentId,
    );

    selectionRef.current = nextSelection;
    setSelection(nextSelection);
    setSelectionMessage(t("Builder.compare.componentSelectedMessage"));
  };

  const handleRemove = (detail: BuilderComparisonDetail) => {
    router.replace(
      createBuilderComponentComparisonPath({
        category: resolution.category,
        componentSlugs: resolution.details
          .filter((candidate) => candidate.componentId !== detail.componentId)
          .map((candidate) => candidate.componentSlug),
      }),
    );
  };

  if (!isReady) {
    return (
      <main className="byfpv-builder-page min-h-screen px-5 py-8 sm:px-8">
        <section className="mx-auto flex max-w-6xl flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
            >
              <span aria-hidden="true">←</span>{" "}
              {t("Builder.compare.backToConfiguration")}
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
              {t("Builder.compare.title")}
            </h1>
            <p
              aria-live="polite"
              className="mt-6 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]"
            >
              {t("Builder.compare.restoring")}
            </p>
          </header>
        </section>
      </main>
    );
  }

  if (hadComparisonStateError || !stateByComponentId) {
    return (
      <main className="byfpv-builder-page min-h-screen px-5 py-8 sm:px-8">
        <section className="mx-auto flex max-w-6xl flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
            >
              <span aria-hidden="true">←</span>{" "}
              {t("Builder.compare.backToConfiguration")}
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
              {t("Builder.compare.title")}
            </h1>
            <p
              role="alert"
              className="mt-6 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5 text-sm font-semibold leading-6 text-[var(--byfpv-text)]"
            >
              {t("Builder.compare.loadError")}
            </p>
            <button
              type="button"
              onClick={resetSelection}
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
            >
              {t("Builder.compare.loadErrorReset")}
            </button>
          </header>
        </section>
      </main>
    );
  }

  return (
    <main className="byfpv-builder-page min-h-screen px-5 py-8 sm:px-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            <span aria-hidden="true">←</span>{" "}
            {t("Builder.compare.backToConfiguration")}
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {t("Builder.compare.title")}
          </h1>
          <p className="mt-5 text-lg leading-8 text-[var(--byfpv-muted)]">
            {t("Builder.compare.subtitle")}
          </p>
        </header>

        {parsedQuery.isInvalid || resolution.isInvalid ? (
          <p
            role="status"
            className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]"
          >
            {t("Builder.compare.invalidSelectionNotice")}
          </p>
        ) : null}

        <ComparisonSelector
          key={searchParams.toString()}
          catalogs={catalogs}
          resolution={resolution}
        />

        <p
          aria-live="polite"
          className="text-sm font-semibold text-[var(--byfpv-muted)]"
        >
          {selectionMessage}
        </p>

        {resolution.details.length === 0 ? (
          <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5">
            <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
              {t("Builder.compare.prepareTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
              {t("Builder.compare.prepareSubtitle")}
            </p>
          </section>
        ) : (
          <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {resolution.details.map((detail) => {
              const state = stateByComponentId.get(detail.componentId);

              return state ? (
                <ComparedComponentCard
                  key={detail.componentId}
                  detail={detail}
                  state={state}
                  onSelect={handleSelect}
                  onRemove={handleRemove}
                  offer={
                    marketOffers[
                      createBuilderPublicMarketOfferTargetKey(
                        detail.categorySlug === "fc-esc-stack"
                          ? "bundle"
                          : "component",
                        detail.componentId,
                      )
                    ] ?? null
                  }
                />
              ) : null;
            })}
          </section>
        )}

        {resolution.details.length > 0 ? (
          <p>
            <ComparatorMethodLink label={t("ComparatorMethod.linkLabel")} />
          </p>
        ) : null}

        {resolution.details.length === 1 ? (
          <p className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]">
            {t("Builder.compare.needAnotherComponent")}
          </p>
        ) : null}

        {resolution.details.length >= 2 ? (
          <ComparisonTable details={resolution.details} />
        ) : null}
      </section>
    </main>
  );
}
