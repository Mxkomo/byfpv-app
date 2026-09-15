"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "../../../../i18n/navigation";
import { deleteCommunityPost, updateCommunityPost } from "../community-actions";

const MAX_TITLE_LENGTH = 100;
const MAX_STORY_LENGTH = 5000;

const SECONDARY_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:!text-[var(--byfpv-muted)] disabled:opacity-50 disabled:hover:border-[var(--byfpv-border)] disabled:hover:!text-[var(--byfpv-muted)]";
const DESTRUCTIVE_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-danger)] transition-colors hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50";
const INPUT_CLASSNAME =
  "w-full rounded-md !border-[var(--byfpv-border)] !bg-[var(--byfpv-surface-raised)] !text-[var(--byfpv-text)] px-3 py-2 outline-none focus:border-[var(--byfpv-accent)]";

export function CommunityPostOwnerActions({
  postId,
  initialTitle,
  initialStory,
}: {
  postId: string;
  initialTitle: string;
  initialStory: string | null;
}) {
  const t = useTranslations("Community.post");
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [story, setStory] = useState(initialStory ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage("");

    const result = await updateCommunityPost(
      postId,
      title,
      story.trim().length === 0 ? null : story,
    );

    setIsSaving(false);

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    setStatusMessage(t("updated"));
    setIsEditing(false);
    router.refresh();
  };

  const handleDelete = async () => {
    if (!window.confirm(t("deleteConfirm"))) {
      return;
    }

    setIsDeleting(true);
    setErrorMessage("");

    const result = await deleteCommunityPost(postId);

    if (!result.ok) {
      setIsDeleting(false);
      setErrorMessage(result.error);
      return;
    }

    router.push("/builder/saved");
  };

  if (isEditing) {
    return (
      <div className="mt-4 flex flex-col gap-3 rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 shadow-lg">
        <div>
          <label className="text-sm font-semibold text-[var(--byfpv-text)]">
            {t("titleLabel")}
          </label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={`mt-2 ${INPUT_CLASSNAME}`}
          />
          <p className="mt-1 text-xs text-[var(--byfpv-muted)]">
            {t("titleCounter", { count: title.length })}
          </p>
        </div>
        <div>
          <label className="text-sm font-semibold text-[var(--byfpv-text)]">
            {t("storyLabel")}
          </label>
          <textarea
            rows={5}
            maxLength={MAX_STORY_LENGTH}
            value={story}
            onChange={(event) => setStory(event.target.value)}
            className={`mt-2 ${INPUT_CLASSNAME}`}
          />
          <p className="mt-1 text-xs text-[var(--byfpv-muted)]">
            {t("storyCounter", { count: story.length })}
          </p>
        </div>
        {errorMessage ? (
          <p
            role="alert"
            className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-danger)]"
          >
            {errorMessage}
          </p>
        ) : null}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm"
          >
            {t("saveButton")}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              setIsEditing(false);
              setTitle(initialTitle);
              setStory(initialStory ?? "");
              setErrorMessage("");
            }}
            className={SECONDARY_BUTTON_CLASSNAME}
          >
            {t("cancelButton")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-2">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className={SECONDARY_BUTTON_CLASSNAME}
        >
          {t("editButton")}
        </button>
        <button
          type="button"
          disabled={isDeleting}
          onClick={handleDelete}
          className={DESTRUCTIVE_BUTTON_CLASSNAME}
        >
          {t("deleteButton")}
        </button>
      </div>
      {statusMessage ? (
        <p aria-live="polite" className="text-sm font-semibold text-[var(--byfpv-text)]">
          {statusMessage}
        </p>
      ) : null}
      {errorMessage ? (
        <p
          role="alert"
          className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-danger)]"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
