"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link } from "../../../../i18n/navigation";
import { formatSavedBuildDate } from "../../builder/saved/format-saved-build-date";
import { createComment, deleteComment } from "../community-actions";

const MAX_COMMENT_LENGTH = 1000;

const SECONDARY_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent-text)] disabled:cursor-not-allowed disabled:!text-[var(--byfpv-muted)] disabled:opacity-50 disabled:hover:border-[var(--byfpv-border)] disabled:hover:!text-[var(--byfpv-muted)]";
const GHOST_DESTRUCTIVE_BUTTON_CLASSNAME =
  "inline-flex min-h-8 items-center justify-center rounded-md px-2 text-xs font-semibold text-[var(--byfpv-muted)] transition-colors hover:text-[var(--byfpv-danger)] disabled:cursor-not-allowed disabled:opacity-50";
const INPUT_CLASSNAME =
  "w-full rounded-md !border-[var(--byfpv-border)] !bg-[var(--byfpv-surface-raised)] !text-[var(--byfpv-text)] px-3 py-2 outline-none focus:border-[var(--byfpv-accent)]";

export type CommunityPostComment = {
  id: string;
  userId: string;
  content: string;
  createdAt: string;
  authorUsername: string | null;
};

export function CommunityPostComments({
  postId,
  currentUserId,
  currentUsername,
  initialComments,
}: {
  postId: string;
  currentUserId: string | null;
  currentUsername: string | null;
  initialComments: CommunityPostComment[];
}) {
  const t = useTranslations("Community.comments");
  const locale = useLocale();
  const [comments, setComments] = useState(initialComments);
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (content.trim().length === 0) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    const result = await createComment(postId, content);

    setIsSubmitting(false);

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    setComments((current) => [
      ...current,
      {
        id: result.commentId,
        userId: currentUserId ?? "",
        content: content.trim(),
        createdAt: new Date().toISOString(),
        authorUsername: currentUsername,
      },
    ]);
    setContent("");
  };

  const handleDelete = async (commentId: string) => {
    if (!window.confirm(t("deleteConfirm"))) {
      return;
    }

    setDeletingId(commentId);
    setErrorMessage("");

    const result = await deleteComment(commentId);

    setDeletingId(null);

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    setComments((current) => current.filter((comment) => comment.id !== commentId));
  };

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
        {t("heading")}
      </h2>

      {comments.length === 0 ? (
        <p className="text-sm text-[var(--byfpv-muted)]">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-[14px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[var(--byfpv-text)]">
                  {comment.authorUsername ?? t("anonymousAuthor")}
                  <span className="ml-2 font-normal text-[var(--byfpv-muted)]">
                    {formatSavedBuildDate(comment.createdAt, locale)}
                  </span>
                </p>
                {currentUserId && currentUserId === comment.userId ? (
                  <button
                    type="button"
                    disabled={deletingId === comment.id}
                    onClick={() => handleDelete(comment.id)}
                    className={GHOST_DESTRUCTIVE_BUTTON_CLASSNAME}
                  >
                    {t("deleteButton")}
                  </button>
                ) : null}
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--byfpv-text)]">
                {comment.content}
              </p>
            </li>
          ))}
        </ul>
      )}

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm text-[var(--byfpv-danger)]"
        >
          {errorMessage}
        </p>
      ) : null}

      {currentUserId ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <textarea
            value={content}
            maxLength={MAX_COMMENT_LENGTH}
            rows={3}
            placeholder={t("formPlaceholder")}
            onChange={(event) => setContent(event.target.value)}
            className={INPUT_CLASSNAME}
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[var(--byfpv-muted)]">
              {t("counter", { count: content.length })}
            </p>
            <button
              type="submit"
              disabled={isSubmitting || content.trim().length === 0}
              className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-5 text-sm"
            >
              {isSubmitting ? t("posting") : t("submitButton")}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4">
          <p className="text-sm text-[var(--byfpv-muted)]">{t("signInPrompt")}</p>
          <Link href="/auth" className={SECONDARY_BUTTON_CLASSNAME}>
            {t("signInCta")}
          </Link>
        </div>
      )}
    </section>
  );
}
