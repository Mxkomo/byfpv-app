"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";

/** Horizontal travel (px) a touch must cover to count as a swipe — below
 * it, or when the gesture is mostly vertical, it is a tap or a scroll. */
const SWIPE_THRESHOLD_PX = 50;

export type CommunityPostPhotoGalleryLabels = {
  /** "{index}" and "{count}" are replaced. */
  openPhoto: string;
  dialog: string;
  close: string;
  previous: string;
  next: string;
  /** "{index}" and "{count}" are replaced. */
  counter: string;
};

function formatPosition(template: string, index: number, count: number) {
  return template
    .replace("{index}", String(index + 1))
    .replace("{count}", String(count));
}

function ChevronIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true">
      <path
        d={direction === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Grille des photos d'un post + visionneuse plein écran : clic sur une
// miniature pour l'ouvrir, flèches (boutons, clavier ←/→, balayage tactile)
// pour passer d'une photo à l'autre en boucle, fermeture par Échap, par le
// bouton ou par un clic hors de la photo.
export function CommunityPostPhotoGallery({
  photos,
  labels,
}: {
  photos: ReadonlyArray<{ id: string; photoUrl: string }>;
  labels: CommunityPostPhotoGalleryLabels;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const thumbnailRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const lastOpenedIndexRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const count = photos.length;
  const isOpen = openIndex !== null;

  const close = useCallback(() => setOpenIndex(null), []);
  const showPrevious = useCallback(
    () => setOpenIndex((index) => (index === null ? null : (index - 1 + count) % count)),
    [count],
  );
  const showNext = useCallback(
    () => setOpenIndex((index) => (index === null ? null : (index + 1) % count)),
    [count],
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      } else if (event.key === "ArrowLeft") {
        showPrevious();
      } else if (event.key === "ArrowRight") {
        showNext();
      }
    };
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, close, showPrevious, showNext]);

  // Rend le focus à la miniature de la dernière photo vue à la fermeture.
  useEffect(() => {
    if (openIndex !== null) {
      lastOpenedIndexRef.current = openIndex;
      return;
    }

    if (lastOpenedIndexRef.current !== null) {
      thumbnailRefs.current[lastOpenedIndexRef.current]?.focus();
      lastOpenedIndexRef.current = null;
    }
  }, [openIndex]);

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      close();
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = event.changedTouches[0];
    touchStartRef.current = null;

    if (!start || !touch || count < 2) {
      return;
    }

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX || Math.abs(deltaX) < Math.abs(deltaY)) {
      return;
    }

    if (deltaX < 0) {
      showNext();
    } else {
      showPrevious();
    }
  };

  const openPhoto = openIndex === null ? null : photos[openIndex];
  const navigationButtonClassName =
    "absolute top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/60 p-2 text-white transition-colors hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white sm:block";

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            ref={(element) => {
              thumbnailRefs.current[index] = element;
            }}
            type="button"
            onClick={() => setOpenIndex(index)}
            aria-label={formatPosition(labels.openPhoto, index, count)}
            className="block cursor-zoom-in overflow-hidden rounded-md border border-[var(--byfpv-border)] transition-colors hover:border-[var(--byfpv-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--byfpv-accent)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- URL Supabase Storage dynamique, hors domaines connus de next/image */}
            <img src={photo.photoUrl} alt="" className="aspect-square w-full object-cover" />
          </button>
        ))}
      </div>

      {openPhoto && openIndex !== null
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={labels.dialog}
              onClick={handleBackdropClick}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-12"
            >
              <button
                ref={closeButtonRef}
                type="button"
                onClick={close}
                aria-label={labels.close}
                className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white transition-colors hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <CloseIcon />
              </button>

              {count > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={showPrevious}
                    aria-label={labels.previous}
                    className={`${navigationButtonClassName} left-3`}
                  >
                    <ChevronIcon direction="left" />
                  </button>
                  <button
                    type="button"
                    onClick={showNext}
                    aria-label={labels.next}
                    className={`${navigationButtonClassName} right-3`}
                  >
                    <ChevronIcon direction="right" />
                  </button>
                </>
              ) : null}

              {/* eslint-disable-next-line @next/next/no-img-element -- URL Supabase Storage dynamique, hors domaines connus de next/image */}
              <img
                key={openPhoto.id}
                src={openPhoto.photoUrl}
                alt=""
                className="max-h-full max-w-full select-none rounded-md object-contain"
                draggable={false}
              />

              {count > 1 ? (
                <p
                  aria-live="polite"
                  className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold text-white"
                >
                  {formatPosition(labels.counter, openIndex, count)}
                </p>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
