"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getLanguageName } from "../i18n/language-names";
import { routing } from "../i18n/routing";
import { changeLanguageAction } from "./language-actions";

function GlobeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.5 3.75 5.75 3.75 9s-1.25 6.5-3.75 9c-2.5-2.5-3.75-5.75-3.75-9S9.5 5.5 12 3Z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function LanguageSelector({
  locale,
  label,
  ariaLabel,
}: {
  locale: string;
  label: string;
  ariaLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);

  // Close on a completed navigation, using React's "adjust state during
  // render" pattern. Deliberately NOT closed from the menu item's onClick:
  // a click is a discrete-priority event, so React would flush that state
  // update synchronously and unmount the <form> before the browser
  // dispatches "submit" on it — the server action then never fires and the
  // click does nothing at all, silently. Real mouse clicks hit this; a
  // programmatic element.click() does not, which makes it easy to "verify"
  // a fix that is still broken.
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setIsOpen(false);
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={ariaLabel}
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-10 items-center justify-center gap-1.5 rounded-full px-2.5 text-[var(--byfpv-muted)] outline-none transition-colors hover:bg-[var(--byfpv-surface-raised)] hover:text-[var(--byfpv-text)] focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)]"
      >
        <GlobeIcon />
        <span className="text-sm font-bold uppercase">{locale}</span>
      </button>

      {isOpen ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-52 rounded-[12px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-2 shadow-lg shadow-black/40"
        >
          <p className="px-2 pb-1 pt-1 text-xs font-semibold uppercase text-[var(--byfpv-muted)]">
            {label}
          </p>
          {routing.locales.map((option) => {
            const isActive = option === locale;

            return (
              <form key={option} action={changeLanguageAction}>
                <input type="hidden" name="locale" value={option} />
                <input type="hidden" name="pathname" value={pathname} />
                <button
                  type="submit"
                  role="menuitem"
                  lang={option}
                  aria-current={isActive ? "true" : undefined}
                  className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-[10px] px-2 py-2 text-left text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)] ${
                    isActive
                      ? "bg-[var(--byfpv-surface)] text-[var(--byfpv-accent-text)]"
                      : "text-[var(--byfpv-text)] hover:bg-[var(--byfpv-surface)]"
                  }`}
                >
                  <span>{getLanguageName(option)}</span>
                  {isActive ? <CheckIcon /> : null}
                </button>
              </form>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
