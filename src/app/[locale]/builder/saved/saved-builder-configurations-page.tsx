"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "../../../../i18n/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { useEffect, useId, useState } from "react";
import {
  applyBuilderPublicMarketOfferPrices,
  formatBuilderWeightSummary,
  getBuilderResult,
} from "@/features/builder/builder-result";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";
import { useBuilderSelection } from "../builder-selection-provider";
import { resolveBuilderResultLineOffer } from "../builder-selection-adapters";
import { createBuilderSharePath } from "../builder-selection-share";
import { getBuilderSelectionProgress } from "../builder-dashboard-state";
import { createBuilderPublicMarketOfferPath } from "@/features/builder/builder-public-market-offer";
import { OpenAllOffersButton } from "../open-all-offers-button";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import {
  getSavedBuilderConfigurationNameValidationError,
  resolveSavedBuilderConfiguration,
  type SavedBuilderConfiguration,
} from "../saved-builder-configurations";
import {
  useSavedBuilderConfigurations,
  type CloudBuildDetails,
} from "../saved-builder-configurations-provider";
import { useBuilderShareCopy } from "../use-builder-share-copy";
import {
  shareSavedBuilderConfiguration,
  updateBuildDescription,
  uploadBuildPhoto,
} from "../cloud-saved-builds-actions";
import { formatSavedBuildDate } from "./format-saved-build-date";

const MAX_BUILD_DESCRIPTION_LENGTH = 1000;
const ACCEPTED_BUILD_PHOTO_TYPES = "image/jpeg,image/png,image/webp";

const PANEL_CLASSNAME =
  "rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 shadow-lg sm:p-5";
const SECONDARY_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:!text-[var(--byfpv-muted)] disabled:opacity-50 disabled:hover:border-[var(--byfpv-border)] disabled:hover:!text-[var(--byfpv-muted)]";
const GHOST_BUTTON_CLASSNAME =
  "inline-flex min-h-9 items-center justify-center rounded-md px-3 text-xs font-semibold text-[var(--byfpv-muted)] transition-colors hover:text-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-[var(--byfpv-muted)]";
const DESTRUCTIVE_GHOST_BUTTON_CLASSNAME =
  "inline-flex min-h-9 items-center justify-center rounded-md px-3 text-xs font-semibold text-[var(--byfpv-muted)] transition-colors hover:text-[var(--byfpv-danger)]";
const INPUT_CLASSNAME =
  "w-full rounded-md !border-[var(--byfpv-border)] !bg-[var(--byfpv-surface-raised)] !text-[var(--byfpv-text)] px-3 py-2 outline-none focus:border-[var(--byfpv-accent)]";

function RenameForm({
  initialName,
  onCancel,
  onSubmit,
}: {
  initialName: string;
  onCancel: () => void;
  onSubmit: (name: string) => string | null;
}) {
  const t = useTranslations("Builder.saved");
  const tErrors = useTranslations("Builder.saved.errors");
  const [name, setName] = useState(initialName);
  const [error, setError] = useState("");
  const errorId = useId();

  return (
    <div className={`mt-4 ${PANEL_CLASSNAME}`}>
      <label className="text-sm font-semibold text-[var(--byfpv-muted)]">
        {t("renameForm.label")}
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`mt-2 min-h-11 text-base ${INPUT_CLASSNAME}`}
        />
      </label>
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-sm font-semibold text-[var(--byfpv-danger)]">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => {
            const validationError =
              getSavedBuilderConfigurationNameValidationError(name);

            if (validationError) {
              setError(
                tErrors(validationError === "required" ? "nameRequired" : "nameTooLong"),
              );
              return;
            }

            const result = onSubmit(name);
            if (result) setError(result);
          }}
          className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm"
        >
          {t("renameForm.save")}
        </button>
        <button type="button" onClick={onCancel} className={SECONDARY_BUTTON_CLASSNAME}>
          {t("renameForm.cancel")}
        </button>
      </div>
    </div>
  );
}

function BuildDetailsForm({
  buildId,
  details,
  onClose,
  onDetailsChange,
}: {
  buildId: string;
  details: CloudBuildDetails | undefined;
  onClose: () => void;
  onDetailsChange: (details: CloudBuildDetails) => void;
}) {
  const t = useTranslations("Builder.saved");
  const descriptionInputId = useId();
  const [description, setDescription] = useState(details?.description ?? "");
  const [descriptionStatus, setDescriptionStatus] = useState("");
  const [isSavingDescription, setIsSavingDescription] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<
    { file: File; previewUrl: string } | null
  >(null);
  const [photoStatus, setPhotoStatus] = useState("");
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Cleanup-only effect (no setState in the body): revokes the previous
  // preview's object URL whenever a new file is selected, and on unmount.
  useEffect(() => {
    return () => {
      if (selectedPhoto) {
        URL.revokeObjectURL(selectedPhoto.previewUrl);
      }
    };
  }, [selectedPhoto]);

  const handleSaveDescription = async () => {
    setIsSavingDescription(true);
    setDescriptionStatus("");

    const result = await updateBuildDescription(buildId, description);

    setIsSavingDescription(false);

    if (!result.ok) {
      setDescriptionStatus(result.error);
      return;
    }

    onDetailsChange({
      description: description.trim().length === 0 ? null : description.trim(),
      photoUrl: details?.photoUrl ?? null,
    });
    setDescriptionStatus(t("detailsForm.descriptionSaved"));
  };

  const handleUploadPhoto = async () => {
    if (!selectedPhoto) return;

    setIsUploadingPhoto(true);
    setPhotoStatus("");

    const formData = new FormData();
    formData.set("photo", selectedPhoto.file);
    const result = await uploadBuildPhoto(buildId, formData);

    setIsUploadingPhoto(false);

    if (!result.ok) {
      setPhotoStatus(result.error);
      return;
    }

    onDetailsChange({
      description: details?.description ?? null,
      photoUrl: result.photoUrl,
    });
    setSelectedPhoto(null);
    setPhotoStatus(t("detailsForm.photoSaved"));
  };

  return (
    <div className={`mt-4 flex flex-col gap-5 ${PANEL_CLASSNAME}`}>
      <div>
        <label
          htmlFor={descriptionInputId}
          className="text-sm font-semibold text-[var(--byfpv-muted)]"
        >
          {t("detailsForm.descriptionLabel")}
        </label>
        <textarea
          id={descriptionInputId}
          value={description}
          maxLength={MAX_BUILD_DESCRIPTION_LENGTH}
          rows={4}
          onChange={(event) => setDescription(event.target.value)}
          className={`mt-2 ${INPUT_CLASSNAME}`}
        />
        <p className="mt-1 text-xs text-[var(--byfpv-muted)]">
          {t("detailsForm.descriptionCounter", {
            count: description.length,
          })}
        </p>
        {descriptionStatus ? (
          <p aria-live="polite" className="mt-2 text-sm font-semibold text-[var(--byfpv-text)]">
            {descriptionStatus}
          </p>
        ) : null}
        <button
          type="button"
          disabled={isSavingDescription}
          onClick={handleSaveDescription}
          className={`mt-3 ${SECONDARY_BUTTON_CLASSNAME}`}
        >
          {t("detailsForm.saveDescription")}
        </button>
      </div>

      <div>
        <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
          {t("detailsForm.photoLabel")}
        </p>
        {selectedPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element -- user-chosen local file preview via object URL, not a static/optimizable asset.
          <img
            src={selectedPhoto.previewUrl}
            alt={t("detailsForm.previewAlt")}
            className="mt-2 max-h-48 w-full rounded-md border border-[var(--byfpv-border)] object-cover"
          />
        ) : details?.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote Supabase Storage URL, no local optimization pipeline configured for it.
          <img
            src={details.photoUrl}
            alt={t("detailsForm.currentPhotoAlt")}
            className="mt-2 max-h-48 w-full rounded-md border border-[var(--byfpv-border)] object-cover"
          />
        ) : null}
        <label className={`mt-3 inline-flex cursor-pointer ${SECONDARY_BUTTON_CLASSNAME}`}>
          {details?.photoUrl || selectedPhoto
            ? t("detailsForm.changePhoto")
            : t("detailsForm.addPhoto")}
          <input
            type="file"
            accept={ACCEPTED_BUILD_PHOTO_TYPES}
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setSelectedPhoto(
                file ? { file, previewUrl: URL.createObjectURL(file) } : null,
              );
            }}
            className="sr-only"
          />
        </label>
        {selectedPhoto ? (
          <button
            type="button"
            disabled={isUploadingPhoto}
            onClick={handleUploadPhoto}
            className="byfpv-accent-button ml-2 inline-flex min-h-10 items-center justify-center px-4 text-sm"
          >
            {t("detailsForm.uploadPhoto")}
          </button>
        ) : null}
        {photoStatus ? (
          <p aria-live="polite" className="mt-2 text-sm font-semibold text-[var(--byfpv-text)]">
            {photoStatus}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onClose}
        className={`self-start ${GHOST_BUTTON_CLASSNAME}`}
      >
        {t("detailsForm.close")}
      </button>
    </div>
  );
}

function SavedBuildCard({
  build,
  catalogs,
  marketOffers,
  isSignedIn,
}: {
  build: SavedBuilderConfiguration;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  isSignedIn: boolean;
}) {
  const t = useTranslations("Builder.saved");
  const tRoot = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { setSelection } = useBuilderSelection();
  const {
    renameBuild,
    deleteBuild,
    duplicateBuild,
    cloudDetailsByBuildId,
    setCloudBuildDetails,
  } = useSavedBuilderConfigurations();
  const { copyStatus, manualShareUrl, copyShareUrl } = useBuilderShareCopy();
  const [isRenaming, setIsRenaming] = useState(false);
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [duplicateStatus, setDuplicateStatus] = useState("");
  const [shareStatus, setShareStatus] = useState<
    "idle" | "pending" | "shared" | "error"
  >("idle");
  const [shareError, setShareError] = useState("");
  const resolution = resolveSavedBuilderConfiguration(build, catalogs);
  const baseResult = getBuilderResult(resolution.sanitizedSelection, catalogs, tRoot);
  const resultLineOffers = baseResult.lines.map((line) =>
    resolveBuilderResultLineOffer({ line, catalogs, marketOffers }),
  );
  const result = applyBuilderPublicMarketOfferPrices({
    result: baseResult,
    offers: resultLineOffers,
  });
  const progress = getBuilderSelectionProgress(resolution.sanitizedSelection);
  const offerPaths = resultLineOffers
    .map((offer) => createBuilderPublicMarketOfferPath(offer))
    .filter((path): path is string => path !== null);
  const sharePath = createBuilderSharePath(resolution.sanitizedSelection);
  const canUse =
    !resolution.isUnavailable && resolution.withdrawnStack === null;
  const priceLabel =
    result.price.totalCents === null
      ? t("partialPrice", {
          price: formatComponentPrice(result.price.knownSubtotalCents),
        })
      : formatComponentPrice(result.price.totalCents);

  const handleLoad = () => {
    if (!canUse) return;
    if (window.confirm(t("loadConfirm"))) {
      setSelection(resolution.sanitizedSelection);
      router.push("/builder");
    }
  };

  const handleDelete = () => {
    if (window.confirm(t("deleteConfirm"))) {
      deleteBuild(build.id);
    }
  };

  const handleDuplicate = () => {
    const result = duplicateBuild(build.id);
    setDuplicateStatus(result.ok ? "" : result.error);
  };

  const handleShare = async () => {
    setShareStatus("pending");
    setShareError("");

    const result = await shareSavedBuilderConfiguration({
      id: build.id,
      name: build.name,
      selection: build.selection,
    });

    if (!result.ok) {
      setShareStatus("error");
      setShareError(result.error);
      return;
    }

    setShareStatus("shared");
    await copyShareUrl(`/build/${build.id}`);
  };

  return (
    <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
      <header>
        <h2 className="break-words text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
          {build.name}
        </h2>
        <p className="mt-2 text-sm text-[var(--byfpv-muted)]">
          {t("updatedAt", { date: formatSavedBuildDate(build.updatedAt, locale) })}
        </p>
      </header>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">{t("progressLabel")}</dt>
          <dd className="font-semibold text-[var(--byfpv-text)]">
            {t("progressValue", {
              selected: progress.selectedCount,
              total: progress.totalCount,
            })}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">{t("statusLabel")}</dt>
          <dd className="font-semibold text-[var(--byfpv-text)]">
            {resolution.withdrawnStack
              ? t("status.stackWithdrawn")
              : resolution.isUnavailable
                ? t("status.unavailable")
                : t(`status.${result.status === "missing-data" ? "incomplete" : result.status}`)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">{t("priceLabel")}</dt>
          <dd className="font-semibold text-[var(--byfpv-text)]">{priceLabel}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">{t("weightLabel")}</dt>
          <dd className="font-semibold text-[var(--byfpv-text)]">
            {formatBuilderWeightSummary(result.weight)}
          </dd>
        </div>
      </dl>
      {resolution.isPartiallySanitized ? (
        <p className="mt-4 text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
          {t("partiallySanitizedNotice")}
        </p>
      ) : null}
      {resolution.withdrawnStack ? (
        <p
          className="mt-4 rounded-md border border-amber-500/40 bg-[var(--byfpv-surface)] p-3 text-sm font-semibold leading-6 text-amber-300"
          role="status"
        >
          {t("withdrawnStackNotice", {
            model: resolution.withdrawnStack.bundleModel,
          })}
        </p>
      ) : null}
      <div className="mt-5 flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
          <button
            type="button"
            disabled={!canUse}
            onClick={handleLoad}
            className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm"
          >
            {t("loadButton")}
          </button>
          {sharePath ? (
            <Link href={sharePath} className={SECONDARY_BUTTON_CLASSNAME}>
              {t("viewResult")}
            </Link>
          ) : (
            <button type="button" disabled className={SECONDARY_BUTTON_CLASSNAME}>
              {t("viewResult")}
            </button>
          )}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              disabled={!isSignedIn || shareStatus === "pending"}
              onClick={handleShare}
              title={isSignedIn ? undefined : t("signInToShareTooltip")}
              className={SECONDARY_BUTTON_CLASSNAME}
            >
              {t("createPublicLink")}
            </button>
            <p className="max-w-[220px] text-xs leading-5 text-[var(--byfpv-muted)]">
              {t("publicLinkNotice")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1 border-t border-[var(--byfpv-border)] pt-3">
          <button
            type="button"
            onClick={() => setIsRenaming(true)}
            className={GHOST_BUTTON_CLASSNAME}
          >
            {t("rename")}
          </button>
          <button type="button" onClick={handleDuplicate} className={GHOST_BUTTON_CLASSNAME}>
            {t("duplicate")}
          </button>
          <button
            type="button"
            onClick={() => setIsEditingDetails(true)}
            className={GHOST_BUTTON_CLASSNAME}
          >
            {t("detailsButton")}
          </button>
          <button type="button" onClick={handleDelete} className={DESTRUCTIVE_GHOST_BUTTON_CLASSNAME}>
            {t("delete")}
          </button>
        </div>
      </div>
      <p aria-live="polite" className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
        {copyStatus === "copied" ? t("copied") : null}
        {copyStatus === "manual" ? t("manual") : null}
      </p>
      {duplicateStatus ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
          {duplicateStatus}
        </p>
      ) : null}
      {shareStatus === "shared" ? (
        <p aria-live="polite" className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
          {t("sharedPublicly")}
        </p>
      ) : null}
      {shareStatus === "error" ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-[var(--byfpv-danger)]">
          {shareError}
        </p>
      ) : null}
      {copyStatus === "manual" ? (
        <input
          readOnly
          value={manualShareUrl}
          onFocus={(event) => event.currentTarget.select()}
          className={`mt-2 min-h-11 text-sm ${INPUT_CLASSNAME}`}
          aria-label={t("manualInputLabel")}
        />
      ) : null}
      <div className="mt-4">
        <OpenAllOffersButton offerPaths={offerPaths} />
      </div>
      {isRenaming ? (
        <RenameForm
          initialName={build.name}
          onCancel={() => setIsRenaming(false)}
          onSubmit={(name) => {
            const result = renameBuild(build.id, name);
            if (!result.ok) return result.error;
            setIsRenaming(false);
            return null;
          }}
        />
      ) : null}
      {isEditingDetails ? (
        <BuildDetailsForm
          buildId={build.id}
          details={cloudDetailsByBuildId[build.id]}
          onClose={() => setIsEditingDetails(false)}
          onDetailsChange={(details) => setCloudBuildDetails(build.id, details)}
        />
      ) : null}
    </article>
  );
}

export function SavedBuilderConfigurationsPage({
  catalogs,
  marketOffers,
  isSignedIn,
  username,
}: {
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  isSignedIn: boolean;
  username: string | null;
}) {
  const t = useTranslations("Builder.saved");
  const { builds, isHydrated } = useSavedBuilderConfigurations();

  if (!isHydrated) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="mx-auto max-w-6xl">
          <h1 className="text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {t("title")}
          </h1>
          <p aria-live="polite" className={`mt-6 text-sm font-semibold leading-6 text-[var(--byfpv-muted)] ${PANEL_CLASSNAME}`}>
            {t("restoring")}
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold !text-[var(--byfpv-text)] underline-offset-4 hover:!text-[var(--byfpv-accent)] hover:underline"
          >
            <span aria-hidden="true">←</span> {t("backToBuilder")}
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {t("title")}
          </h1>
          {username ? (
            <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
              {t("greeting", { username })}
            </p>
          ) : null}
        </header>
        {builds.length === 0 ? (
          <p className={`text-sm font-semibold text-[var(--byfpv-muted)] ${PANEL_CLASSNAME}`}>
            {t("empty")}
          </p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {builds.map((build) => (
              <SavedBuildCard
                key={build.id}
                build={build}
                catalogs={catalogs}
                marketOffers={marketOffers}
                isSignedIn={isSignedIn}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
