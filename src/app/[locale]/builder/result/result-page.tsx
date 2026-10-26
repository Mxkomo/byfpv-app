"use client";

import { useLocale, useTranslations } from "next-intl";
import { getLocalizedPathname } from "../../../../i18n/pathnames";
import { Link } from "../../../../i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { useState } from "react";
import {
  createBuilderPublicMarketOfferPath,
  getExactBuilderPublicMarketOfferPriceCents,
  isBuilderPublicMarketOfferIndicativeOnly,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";
import {
  formatBuilderWeight,
  formatBuilderWeightSummary,
  applyBuilderPublicMarketOfferPrices,
  type BuilderResultComponentLine,
} from "../../../../features/builder/builder-result";
import {
  formatComponentPrice,
  formatNullableComponentPrice,
} from "../../../../features/builder/format-component-price";
import { createBuilderComponentDetailPath } from "../builder-component-detail";
import { resolveBuilderResultLineOffer } from "../builder-selection-adapters";
import { useBuilderSelection } from "../builder-selection-provider";
import {
  canShareBuilderSelection,
  createBuilderSharePath,
  getBuilderResultPathWithoutShareParam,
} from "../builder-selection-share";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";
import { resolveBuilderResultPageStateSafely } from "./result-page-state";
import { useBuilderShareCopy } from "../use-builder-share-copy";
import { useSavedBuilderConfigurations } from "../saved-builder-configurations-provider";
import { getSavedBuilderConfigurationNameValidationError } from "../saved-builder-configurations";
import { OpenAllOffersButton } from "../open-all-offers-button";
import { VideoAntennaPolarizationNotice } from "../components/video-antenna-polarization-notice";
import { createSpecValueLabels } from "../spec-value-labels";

const SECONDARY_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent-text)] disabled:cursor-not-allowed disabled:!text-[var(--byfpv-muted)] disabled:opacity-50 disabled:hover:border-[var(--byfpv-border)] disabled:hover:!text-[var(--byfpv-muted)]";
const PANEL_CLASSNAME =
  "rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 shadow-lg sm:p-5";

// Category-pair names for each compatibility check id, resolved via
// Builder.categories at render time. Kept here rather than in
// builder-result.ts (which still returns a French check.label used as a
// fallback) to avoid touching that heavily-tested core module for a purely
// cosmetic label — see project_byfpv-i18n-translation-rollout memory.
const CHECK_ID_CATEGORY_SLUGS: Record<string, string[]> = {
  "frame-propeller": ["frame", "propeller"],
  "frame-motor": ["frame", "motor"],
  "motor-propeller": ["motor", "propeller"],
  "motor-battery": ["motor", "battery"],
  "frame-fpv-camera": ["frame", "fpv-camera"],
  "battery-fc-esc-stack": ["battery", "fc-esc-stack"],
  "battery-esc": ["battery", "esc"],
  "battery-flight-controller": ["battery", "flight-controller"],
  "esc-flight-controller": ["esc", "flight-controller"],
  "flight-controller-radio-receiver": ["flight-controller", "radio-receiver"],
  "battery-video-transmitter": ["battery", "video-transmitter"],
  "flight-controller-radio-receiver-video-transmitter": [
    "flight-controller",
    "radio-receiver",
    "video-transmitter",
  ],
  "flight-controller-radio-receiver-video-transmitter-gps-module": [
    "flight-controller",
    "radio-receiver",
    "video-transmitter",
    "gps-module",
  ],
  "video-transmitter-fpv-camera": ["video-transmitter", "fpv-camera"],
  "video-transmitter-video-antenna": ["video-transmitter", "video-antenna"],
};

export function ResultLineCard({
  line,
  offer,
}: {
  line: BuilderResultComponentLine;
  offer: BuilderPublicMarketOffer | null;
}) {
  const t = useTranslations("Builder.result.line");
  const tCategories = useTranslations("Builder.categories");
  const tOffer = useTranslations("Builder.detail.offer");
  const tCard = useTranslations("CatalogComponentCard");
  const tPack = useTranslations("OfferPack");
  const specLabels = createSpecValueLabels(useTranslations("SpecValue"));
  const locale = useLocale();
  const purchase = line.purchase;
  const detailPath =
    line.slug === "fc-esc-stack"
      ? `/builder/components/fc-esc-stack/${encodeURIComponent(line.componentSlug)}`
      : createBuilderComponentDetailPath(line.slug, line.componentSlug);
  const offerPath = createBuilderPublicMarketOfferPath(offer);
  const exactOfferPrice = getExactBuilderPublicMarketOfferPriceCents(offer);
  const publicUnitPrice = exactOfferPrice ?? line.unitPriceCents;
  const listingPrice = offer?.scope === "listing" ? offer.priceCents : null;

  return (
    <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
      <header>
        <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
          {tCategories(line.slug)}
        </p>
        <h3 className="mt-1 break-words text-lg font-bold tracking-normal text-[var(--byfpv-text)]">
          {line.brand} — {line.model}
        </h3>
      </header>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">{t("quantity")}</dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {line.quantity}
          </dd>
        </div>
        {offer?.scope === "listing" ? (
          <div>
            <dt className="font-medium text-[var(--byfpv-muted)]">
              {tOffer("priceListing")}
            </dt>
            <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
              {formatNullableComponentPrice(listingPrice, specLabels.unknownPrice, locale)}
            </dd>
            <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
              {t("listingPriceNotice")}
            </p>
          </div>
        ) : null}
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">
            {purchase ? tPack("lotPrice") : t("unitPrice")}
          </dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {formatNullableComponentPrice(
              purchase?.kind === "unverified-pack"
                ? purchase.lotPriceCents
                : publicUnitPrice,
              specLabels.unknownPrice,
              locale,
            )}
          </dd>
          {purchase?.kind === "packs" ? (
            <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
              {tPack("lotOf", { count: purchase.packUnitCount })}
            </p>
          ) : null}
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">{t("subtotalPrice")}</dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {purchase?.kind === "unverified-pack"
              ? tPack("unverifiedShort")
              : formatNullableComponentPrice(line.subtotalPriceCents, specLabels.unknownPrice, locale)}
          </dd>
          {purchase?.kind === "packs" ? (
            <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
              {tPack("toBuy", {
                packCount: purchase.packCount,
                packUnitCount: purchase.packUnitCount,
              })}
            </p>
          ) : purchase?.kind === "unverified-pack" ? (
            <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
              {tPack("unverified")}
            </p>
          ) : null}
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">{t("unitWeight")}</dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {formatBuilderWeight(line.unitWeightGrams, specLabels.weight)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">
            {t("subtotalWeight")}
          </dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {formatBuilderWeight(line.subtotalWeightGrams, specLabels.weight)}
          </dd>
        </div>
      </dl>
      {detailPath ? (
        <Link href={detailPath} className={`mt-4 ${SECONDARY_BUTTON_CLASSNAME}`}>
          {tCard("viewDetails")}
        </Link>
      ) : null}
      {offerPath ? (
        // Native <a>, not next-intl's Link: /out/offer/[offerId] lives
        // outside [locale] and must never get an /en prefix (see
        // UNLOCALIZED_PATH_PREFIXES in proxy.ts).
        <a
          href={offerPath}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="byfpv-accent-button ml-0 mt-3 inline-flex min-h-10 items-center justify-center px-4 text-sm sm:ml-3"
        >
          {tOffer("viewOffer")}
        </a>
      ) : (
        <p className="mt-3 text-sm font-medium text-[var(--byfpv-muted)]">
          {isBuilderPublicMarketOfferIndicativeOnly(offer)
            ? tOffer("indicativePriceNoLink")
            : tOffer("noOfferForMarket")}
        </p>
      )}
    </article>
  );
}

export function BuilderResultPage({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = useTranslations("Builder.result");
  const tSaved = useTranslations("Builder.saved.errors");
  const tDashboard = useTranslations("Builder.dashboard");
  const tCategories = useTranslations("Builder.categories");
  const tPack = useTranslations("OfferPack");
  const tRoot = useTranslations();
  const locale = useLocale();
  const specLabels = createSpecValueLabels(useTranslations("SpecValue"));
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSelection, resetSelection, editingBuildId, setEditingBuildId } =
    useBuilderSelection();
  const {
    builds: savedBuilds,
    saveBuild,
    replaceBuild,
    isHydrated: areSavedBuildsHydrated,
  } = useSavedBuilderConfigurations();
  const { selection: localSelection, isReady } =
    useSanitizedBuilderSelection(catalogs);
  const { copyStatus, manualShareUrl, copyShareUrl } = useBuilderShareCopy();
  const [saveName, setSaveName] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [isSaveNameError, setIsSaveNameError] = useState(false);

  if (!isReady) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="byfpv-builder-container flex flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline"
            >
              <span aria-hidden="true">←</span> {t("backToConfiguration")}
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
              {t("title")}
            </h1>
            <p aria-live="polite" className={`mt-6 text-sm font-semibold leading-6 text-[var(--byfpv-muted)] ${PANEL_CLASSNAME}`}>
              {t("restoring")}
            </p>
          </header>
        </section>
      </main>
    );
  }

  const { sharedResolution, baseResult, hadError } =
    resolveBuilderResultPageStateSafely({
      localSelection,
      searchParams: new URLSearchParams(searchParams.toString()),
      catalogs,
      t: tRoot,
    });

  if (hadError || !sharedResolution || !baseResult) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="byfpv-builder-container flex flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline"
            >
              <span aria-hidden="true">←</span> {t("backToConfiguration")}
            </Link>
            <p
              role="alert"
              className={`mt-6 text-sm font-semibold leading-6 text-[var(--byfpv-text)] ${PANEL_CLASSNAME}`}
            >
              {t("loadError")}
            </p>
            <button
              type="button"
              onClick={resetSelection}
              className={`mt-4 ${SECONDARY_BUTTON_CLASSNAME}`}
            >
              {t("loadErrorReset")}
            </button>
          </header>
        </section>
      </main>
    );
  }

  const selection = sharedResolution.displayedSelection;
  const resultLineOffers = baseResult.lines.map((line) =>
    resolveBuilderResultLineOffer({ line, catalogs, marketOffers }),
  );
  const result = applyBuilderPublicMarketOfferPrices({
    result: baseResult,
    offers: resultLineOffers,
  });
  const offerPaths = resultLineOffers
    .map((offer) => createBuilderPublicMarketOfferPath(offer))
    .filter((path): path is string => path !== null);
  const availableOfferCount = offerPaths.length;
  const offerCoverageLabel =
    availableOfferCount === result.lines.length && result.lines.length > 0
      ? t("offerCoverage.all")
      : availableOfferCount === 0
        ? t("offerCoverage.none")
        : t("offerCoverage.some");
  const sharePath = createBuilderSharePath(selection);
  const canShare = canShareBuilderSelection(selection) && sharePath !== null;
  const statusLabel = tDashboard(`resultStatus.${result.status}`);

  const handleCopyShareLink = async () => {
    if (!sharePath) {
      return;
    }

    // Share in the visitor's language (/en/builder/result?… on English pages).
    await copyShareUrl(getLocalizedPathname(locale, sharePath));
  };

  const handleImportSharedSelection = () => {
    if (sharedResolution.kind !== "shared") {
      return;
    }

    setSelection(sharedResolution.sharedSelection);
    router.push("/builder");
  };

  const editingBuild =
    savedBuilds.find((build) => build.id === editingBuildId) ?? null;

  const handleSaveBuild = () => {
    if (!areSavedBuildsHydrated) {
      setIsSaveNameError(false);
      setSaveStatus(t("save.restoring"));
      return;
    }

    const validationError =
      getSavedBuilderConfigurationNameValidationError(saveName);

    if (validationError) {
      setIsSaveNameError(true);
      setSaveStatus(
        tSaved(validationError === "required" ? "nameRequired" : "nameTooLong"),
      );
      return;
    }

    const result = saveBuild(saveName, selection);

    if (result.ok) {
      setSaveName("");
      setIsSaveNameError(false);
      setSaveStatus(t("save.saved"));
      // The current selection now lives under a brand-new build id — it's
      // no longer "the same build" as whatever was loaded for editing.
      setEditingBuildId(null);
      return;
    }

    setIsSaveNameError(false);
    setSaveStatus(result.error);
  };

  const handleUpdateBuild = () => {
    if (!areSavedBuildsHydrated || !editingBuild) {
      return;
    }

    const result = replaceBuild(editingBuild.id, selection);

    if (result.ok) {
      setSaveStatus(t("save.updated"));
      return;
    }

    setSaveStatus(result.error);
  };

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold !text-[var(--byfpv-text)] underline-offset-4 hover:!text-[var(--byfpv-accent-text)] hover:underline"
          >
            <span aria-hidden="true">←</span> {t("backToConfiguration")}
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-5 text-lg leading-8 text-[var(--byfpv-muted)]">
            {t("subtitle")}
          </p>
        </header>

        {sharedResolution.kind === "invalid" ? (
          <section role="alert" className={`text-sm font-semibold leading-6 text-[var(--byfpv-text)] ${PANEL_CLASSNAME}`}>
            {t("invalidShareLink")}
          </section>
        ) : null}

        {sharedResolution.kind === "shared" ? (
          <section className={PANEL_CLASSNAME}>
            <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
              {t("shared.title")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
              {t("shared.subtitle")}
            </p>
            {sharedResolution.isSanitizedSharedSelection ? (
              <p className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
                {t("shared.sanitizedNotice")}
              </p>
            ) : null}
            {sharedResolution.withdrawnStack ? (
              <p
                className="mt-3 rounded-md border border-amber-500/40 bg-[var(--byfpv-surface)] p-3 text-sm font-semibold leading-6 text-amber-300"
                role="status"
              >
                {t("shared.withdrawnStackNotice", {
                  model: sharedResolution.withdrawnStack.bundleModel,
                })}
              </p>
            ) : null}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={sharedResolution.withdrawnStack !== null}
                onClick={handleImportSharedSelection}
                className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm"
              >
                {t("shared.useThisConfiguration")}
              </button>
              <Link
                href={getBuilderResultPathWithoutShareParam()}
                className={SECONDARY_BUTTON_CLASSNAME}
              >
                {t("shared.viewSavedConfiguration")}
              </Link>
            </div>
          </section>
        ) : null}

        <section className={PANEL_CLASSNAME}>
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {t("share.title")}
          </h2>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            {t("share.subtitle")}
          </p>
          <button
            type="button"
            disabled={!canShare}
            onClick={handleCopyShareLink}
            className="byfpv-accent-button mt-5 inline-flex min-h-10 items-center justify-center px-4 text-sm"
          >
            {t("share.copyButton")}
          </button>
          <p aria-live="polite" className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
            {copyStatus === "copied" ? t("share.copied") : null}
            {copyStatus === "manual" ? t("share.manual") : null}
          </p>
          {copyStatus === "manual" ? (
            <input
              readOnly
              value={manualShareUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-3 min-h-12 w-full rounded-md !border-[var(--byfpv-border)] !bg-[var(--byfpv-surface-raised)] !text-[var(--byfpv-text)] px-4 py-2 text-sm outline-none focus:border-[var(--byfpv-accent)]"
              aria-label={t("share.manualInputLabel")}
            />
          ) : null}
        </section>

        <section className={PANEL_CLASSNAME}>
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {t("save.title")}
          </h2>
          {!areSavedBuildsHydrated ? (
            <p aria-live="polite" className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]">
              {t("save.restoring")}
            </p>
          ) : null}
          {editingBuild ? (
            <p className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]">
              {t("save.editingNotice", { name: editingBuild.name })}
            </p>
          ) : null}
          {editingBuild ? (
            <button
              type="button"
              disabled={!areSavedBuildsHydrated}
              onClick={handleUpdateBuild}
              className="byfpv-accent-button mt-4 inline-flex min-h-10 items-center justify-center px-4 text-sm"
            >
              {t("save.updateButton")}
            </button>
          ) : null}
          <div className="mt-4 max-w-xl">
            <label
              htmlFor="saved-build-name"
              className="text-sm font-semibold text-[var(--byfpv-muted)]"
            >
              {t("save.nameLabel")}
            </label>
            <input
              id="saved-build-name"
              value={saveName}
              disabled={!areSavedBuildsHydrated}
              aria-invalid={isSaveNameError ? true : undefined}
              aria-describedby={
                isSaveNameError ? "saved-build-name-status" : undefined
              }
              onChange={(event) => {
                setSaveName(event.target.value);
                if (saveStatus) {
                  setSaveStatus("");
                  setIsSaveNameError(false);
                }
              }}
              className="mt-2 min-h-12 w-full rounded-md !border-[var(--byfpv-border)] !bg-[var(--byfpv-surface-raised)] !text-[var(--byfpv-text)] px-4 py-2 text-base outline-none focus:border-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <button
            type="button"
            disabled={!areSavedBuildsHydrated || !canShareBuilderSelection(selection)}
            onClick={handleSaveBuild}
            className={
              editingBuild
                ? "mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent-text)] disabled:cursor-not-allowed disabled:opacity-50"
                : "byfpv-accent-button mt-4 inline-flex min-h-10 items-center justify-center px-4 text-sm"
            }
          >
            {editingBuild ? t("save.saveAsNewButton") : t("save.saveButton")}
          </button>
          <p
            id="saved-build-name-status"
            role={isSaveNameError ? "alert" : undefined}
            aria-live="polite"
            className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]"
          >
            {saveStatus}
          </p>
          <Link
            href="/builder/saved"
            className="mt-3 inline-flex text-sm font-semibold !text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
          >
            {t("save.viewSaved")}
          </Link>
        </section>

        {result.status === "incomplete" ? (
          <section className={PANEL_CLASSNAME}>
            <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
              {t("incomplete.title")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
              {t("incomplete.subtitle")}
            </p>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
              {result.missingComponentSlugs.map((slug) => (
                <li key={slug}>{t(`missingComponent.${slug}`)}</li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <section className="grid gap-4 lg:grid-cols-3">
              <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
                <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
                  {t("compatibilityTitle")}
                </h2>
                <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
                  {statusLabel}
                </p>
              </article>
              <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
                <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
                  {tDashboard("summary.totalWeight")}
                </h2>
                <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
                  {formatBuilderWeightSummary(result.weight, specLabels.weight)}
                </p>
              </article>
              <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
                <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
                  {result.price.totalCents === null
                    ? t("totalPrice")
                    : result.price.isExact
                      ? t("exactTotalPrice")
                      : t("informativeTotalPrice")}
                </h2>
                <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
                  {formatNullableComponentPrice(result.price.totalCents, specLabels.unknownPrice, locale)}
                </p>
                {result.price.totalCents !== null && !result.price.isExact ? (
                  <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
                    {t("priceNotExactNotice", {
                      exactNote:
                        result.price.exactSubtotalCents > 0
                          ? t("exactSubtotalNote", {
                              amount: formatComponentPrice(
                                result.price.exactSubtotalCents,
                                locale,
                              ),
                            })
                          : "",
                    })}
                  </p>
                ) : null}
                {result.lines.some((line) => line.priceSource === "unavailable") ? (
                  <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
                    {t("excludedFromTotal", {
                      // price.unavailableCategories holds French titles;
                      // translate from each line's slug instead.
                      categories: result.lines
                        .filter((line) => line.priceSource === "unavailable")
                        .map((line) => tCategories(line.slug))
                        .join(", "),
                    })}
                  </p>
                ) : null}
                {result.lines.some((line) => line.priceSource === "unverified-pack") ? (
                  <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
                    {tPack("excludedFromTotal", {
                      categories: result.lines
                        .filter((line) => line.priceSource === "unverified-pack")
                        .map((line) => tCategories(line.slug))
                        .join(", "),
                    })}
                  </p>
                ) : null}
              </article>
            </section>

            <section>
              <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
                {t("compatibilityChecksTitle")}
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {result.compatibilityChecks.map((check) => (
                  <article key={check.id} className={`min-w-0 ${PANEL_CLASSNAME}`}>
                    <h3 className="break-words text-lg font-bold tracking-normal text-[var(--byfpv-text)]">
                      {(CHECK_ID_CATEGORY_SLUGS[check.id] ?? [])
                        .map((slug) => tCategories(slug))
                        .join(" - ") || check.label}
                    </h3>
                    <p
                      className={`mt-2 inline-flex rounded-md px-2 py-1 text-sm font-semibold ${
                        check.compatibilityStatus === "compatible"
                          ? "bg-[var(--byfpv-surface)] text-[var(--byfpv-success)]"
                          : check.compatibilityStatus === "warning" ||
                              check.compatibilityStatus === "missing-data"
                            ? "bg-[var(--byfpv-surface)] text-amber-400"
                            : "bg-[var(--byfpv-surface)] text-[var(--byfpv-danger)]"
                      }`}
                    >
                      {t(`checkStatus.${check.compatibilityStatus}`)}
                    </p>
                    {check.reasons.length > 0 ? (
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
                        {check.reasons.map((reason) => (
                          <li key={reason} className="break-words">
                            {reason}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>

            {result.resolvedComponents.videoAntenna ? (
              <VideoAntennaPolarizationNotice
                polarization={
                  result.resolvedComponents.videoAntenna.specifications
                    .polarization
                }
              />
            ) : null}

            <section>
              <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
                {t("componentDetailsTitle")}
              </h2>
              <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
                {offerCoverageLabel}
              </p>
              <div className="mt-4">
                <OpenAllOffersButton offerPaths={offerPaths} />
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {result.lines.map((line, index) => (
                  <ResultLineCard
                    key={line.slug}
                    line={line}
                    offer={resultLineOffers[index] ?? null}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </section>
    </main>
  );
}
