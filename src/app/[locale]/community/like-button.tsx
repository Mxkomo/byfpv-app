"use client";

import { useTranslations } from "next-intl";
import { useState, type MouseEvent } from "react";
import { useRouter } from "../../../i18n/navigation";
import { likePost, unlikePost } from "./community-actions";

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
    >
      <path
        d="M12 20.5s-7.5-4.6-9.7-9.2C.7 8 2 4.8 5.2 4 7.4 3.4 9.7 4.3 11 6.2l1 1.4 1-1.4c1.3-1.9 3.6-2.8 5.8-2.2 3.2.8 4.5 4 3 7.3-2.2 4.6-9.7 9.2-9.7 9.2z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Bouton like réutilisé sur la page de détail, la grille /community et la
// section homepage — l'état initial (liké/nombre) vient toujours du serveur
// (voir get-recent-community-posts.ts et /community/[postId]/page.tsx), ce
// composant ne fait que gérer la mise à jour optimiste au clic.
export function LikeButton({
  postId,
  isSignedIn,
  initialIsLiked,
  initialLikeCount,
}: {
  postId: string;
  isSignedIn: boolean;
  initialIsLiked: boolean;
  initialLikeCount: number;
}) {
  const t = useTranslations("Community.likes");
  const router = useRouter();
  const [isLiked, setIsLiked] = useState(initialIsLiked);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [isPending, setIsPending] = useState(false);

  const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
    // Le bouton peut se trouver à l'intérieur d'un Link (carte de post) :
    // ne jamais laisser le clic déclencher la navigation vers le post.
    event.preventDefault();
    event.stopPropagation();

    if (!isSignedIn) {
      router.push("/auth");
      return;
    }

    if (isPending) {
      return;
    }

    const wasLiked = isLiked;
    setIsPending(true);
    setIsLiked(!wasLiked);
    setLikeCount((current) => current + (wasLiked ? -1 : 1));

    const result = wasLiked ? await unlikePost(postId) : await likePost(postId);

    setIsPending(false);

    if (!result.ok) {
      setIsLiked(wasLiked);
      setLikeCount((current) => current + (wasLiked ? 1 : -1));
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-pressed={isLiked}
      aria-label={isLiked ? t("unlikeAriaLabel") : t("likeAriaLabel")}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        isLiked
          ? "border-[var(--byfpv-accent)] !text-[var(--byfpv-accent-text)] bg-[var(--byfpv-surface-raised)]"
          : "border-[var(--byfpv-border)] !text-[var(--byfpv-muted)] bg-[var(--byfpv-surface-raised)] hover:!text-[var(--byfpv-accent-text)] hover:border-[var(--byfpv-accent)]"
      }`}
    >
      <HeartIcon filled={isLiked} />
      <span>{likeCount}</span>
    </button>
  );
}
