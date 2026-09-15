"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState, type FormEvent } from "react";
import { useRouter } from "../../../../i18n/navigation";
import {
  createCommunityPost,
  uploadCommunityPostPhoto,
  type CommunityEligibleBuild,
} from "../community-actions";

const MAX_TITLE_LENGTH = 100;
const MAX_STORY_LENGTH = 5000;
const MAX_PHOTOS = 10;
const ACCEPTED_PHOTO_TYPES = "image/jpeg,image/png,image/webp";

const PANEL_CLASSNAME =
  "rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 shadow-lg sm:p-5";
const SECONDARY_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:!text-[var(--byfpv-muted)] disabled:opacity-50 disabled:hover:border-[var(--byfpv-border)] disabled:hover:!text-[var(--byfpv-muted)]";
const GHOST_BUTTON_CLASSNAME =
  "inline-flex min-h-9 items-center justify-center rounded-md px-3 text-xs font-semibold text-[var(--byfpv-muted)] transition-colors hover:text-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-[var(--byfpv-muted)]";
const INPUT_CLASSNAME =
  "w-full rounded-md !border-[var(--byfpv-border)] !bg-[var(--byfpv-surface-raised)] !text-[var(--byfpv-text)] px-3 py-2 outline-none focus:border-[var(--byfpv-accent)]";

type PendingPhoto = { file: File; previewUrl: string };

export function NewCommunityPostForm({
  builds,
}: {
  builds: CommunityEligibleBuild[];
}) {
  const t = useTranslations("Community.new");
  const router = useRouter();
  const buildSelectId = useId();
  const titleInputId = useId();
  const storyInputId = useId();

  const [savedBuildId, setSavedBuildId] = useState(builds[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [story, setStory] = useState("");
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [status, setStatus] = useState<
    "idle" | "creating-post" | "uploading-photos" | "error"
  >("idle");
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    return () => {
      for (const photo of photos) {
        URL.revokeObjectURL(photo.previewUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cleanup-only: revokes on unmount, not on every `photos` change.
  }, []);

  const isSubmitting = status === "creating-post" || status === "uploading-photos";
  const isSubmitDisabled =
    isSubmitting || !savedBuildId || title.trim().length < 3;

  const handleAddPhotos = (files: FileList | null) => {
    if (!files) return;

    const remainingSlots = MAX_PHOTOS - photos.length;
    const nextPhotos = Array.from(files)
      .slice(0, remainingSlots)
      .map((file) => ({ file, previewUrl: URL.createObjectURL(file) }));

    setPhotos((current) => [...current, ...nextPhotos]);
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((current) => {
      const target = current[index];
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return current.filter((_, i) => i !== index);
    });
  };

  const handleMovePhoto = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    setPhotos((current) => {
      if (targetIndex < 0 || targetIndex >= current.length) {
        return current;
      }
      const next = [...current];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage("");
    setStatus("creating-post");

    const createResult = await createCommunityPost(
      savedBuildId,
      title,
      story.trim().length === 0 ? null : story,
    );

    if (!createResult.ok) {
      setStatus("error");
      setErrorMessage(createResult.error);
      return;
    }

    if (photos.length > 0) {
      setStatus("uploading-photos");

      for (let index = 0; index < photos.length; index += 1) {
        setUploadProgress({ current: index + 1, total: photos.length });

        const formData = new FormData();
        formData.set("photo", photos[index].file);
        const uploadResult = await uploadCommunityPostPhoto(
          createResult.postId,
          formData,
          index,
        );

        if (!uploadResult.ok) {
          setStatus("error");
          setErrorMessage(uploadResult.error);
          router.push(`/community/${createResult.postId}`);
          return;
        }
      }
    }

    router.push(`/community/${createResult.postId}`);
  };

  return (
    <form onSubmit={handleSubmit} className={`flex flex-col gap-5 ${PANEL_CLASSNAME}`}>
      <div className="flex flex-col gap-2">
        <label
          htmlFor={buildSelectId}
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          {t("buildLabel")}
        </label>
        <select
          id={buildSelectId}
          value={savedBuildId}
          onChange={(event) => setSavedBuildId(event.target.value)}
          className={INPUT_CLASSNAME}
        >
          {builds.map((build) => (
            <option key={build.id} value={build.id}>
              {build.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor={titleInputId}
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          {t("titleLabel")}
        </label>
        <input
          id={titleInputId}
          type="text"
          required
          minLength={3}
          maxLength={MAX_TITLE_LENGTH}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={INPUT_CLASSNAME}
        />
        <p className="text-xs text-[var(--byfpv-muted)]">
          {t("titleCounter", { count: title.length })}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor={storyInputId}
          className="text-sm font-semibold text-[var(--byfpv-text)]"
        >
          {t("storyLabel")}
        </label>
        <textarea
          id={storyInputId}
          rows={6}
          maxLength={MAX_STORY_LENGTH}
          value={story}
          onChange={(event) => setStory(event.target.value)}
          className={INPUT_CLASSNAME}
        />
        <p className="text-xs text-[var(--byfpv-muted)]">
          {t("storyCounter", { count: story.length })}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-[var(--byfpv-text)]">
          {t("photosLabel")}
        </p>
        <p className="text-xs text-[var(--byfpv-muted)]">{t("photosHint")}</p>

        {photos.length > 0 ? (
          <div className="mt-1 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo, index) => (
              <div
                key={photo.previewUrl}
                className="relative overflow-hidden rounded-md border border-[var(--byfpv-border)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- user-chosen local file preview via object URL, not a static/optimizable asset. */}
                <img
                  src={photo.previewUrl}
                  alt=""
                  className="aspect-square w-full object-cover"
                />
                <div className="flex items-center justify-between bg-[var(--byfpv-surface-raised)] px-1 py-0.5">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMovePhoto(index, -1)}
                    aria-label={t("moveLeft")}
                    className={GHOST_BUTTON_CLASSNAME}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(index)}
                    aria-label={t("removePhoto")}
                    className={GHOST_BUTTON_CLASSNAME}
                  >
                    ✕
                  </button>
                  <button
                    type="button"
                    disabled={index === photos.length - 1}
                    onClick={() => handleMovePhoto(index, 1)}
                    aria-label={t("moveRight")}
                    className={GHOST_BUTTON_CLASSNAME}
                  >
                    →
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {photos.length < MAX_PHOTOS ? (
          <label
            className={`mt-2 inline-flex w-fit cursor-pointer ${SECONDARY_BUTTON_CLASSNAME}`}
          >
            {t("addPhotosButton")}
            <input
              type="file"
              accept={ACCEPTED_PHOTO_TYPES}
              multiple
              onChange={(event) => {
                handleAddPhotos(event.target.files);
                event.target.value = "";
              }}
              className="sr-only"
            />
          </label>
        ) : null}
      </div>

      {status === "uploading-photos" ? (
        <p aria-live="polite" className="text-sm font-semibold text-[var(--byfpv-text)]">
          {t("uploadingPhotosStatus", uploadProgress)}
        </p>
      ) : null}
      {status === "creating-post" ? (
        <p aria-live="polite" className="text-sm font-semibold text-[var(--byfpv-text)]">
          {t("publishingStatus")}
        </p>
      ) : null}
      {status === "error" && errorMessage ? (
        <p
          role="alert"
          className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-danger)]"
        >
          {errorMessage}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitDisabled}
        className="byfpv-accent-button mt-2 inline-flex min-h-12 items-center justify-center px-6 text-sm"
      >
        {t("publishButton")}
      </button>
    </form>
  );
}
