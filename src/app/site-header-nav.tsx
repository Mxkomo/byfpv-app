"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export function SiteHeaderNav({
  navLinks,
  comparisonBadge,
  desktopAuthStatus,
  mobileAuthStatus,
  languageSelector,
  mainNavLabel,
  openMenuLabel,
  closeMenuLabel,
}: {
  navLinks: ReactNode;
  comparisonBadge: ReactNode;
  desktopAuthStatus: ReactNode;
  mobileAuthStatus: ReactNode;
  languageSelector: ReactNode;
  mainNavLabel: string;
  openMenuLabel: string;
  closeMenuLabel: string;
}) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);

  // Close on a completed navigation (nav link click, or a language switch
  // from the nested LanguageSelector, which also changes the pathname),
  // using React's "adjust state during render" pattern — same mechanism as
  // LanguageSelector's own close-on-navigate logic. Deliberately NOT closed
  // from each nav link's onClick: see the comment in language-selector.tsx
  // for why a discrete click handler can race the actual navigation.
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setIsOpen(false);
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <nav aria-label={mainNavLabel} className="flex min-w-0 flex-1 items-center justify-end">
      <div className="hidden min-w-0 items-center gap-6 lg:flex">
        {navLinks}
        {languageSelector}
        {comparisonBadge}
        {desktopAuthStatus}
      </div>

      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="byfpv-mobile-nav"
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] lg:hidden"
      >
        <span className="sr-only">{isOpen ? closeMenuLabel : openMenuLabel}</span>
        {isOpen ? (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
            <path
              d="M4 7h16M4 12h16M4 17h16"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>

      {isOpen ? (
        <>
          <button
            type="button"
            aria-label={closeMenuLabel}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-10 cursor-default bg-black/50 lg:hidden"
          />
          <div
            id="byfpv-mobile-nav"
            className="absolute inset-x-4 top-full z-20 mt-2 flex flex-col gap-4 rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 lg:hidden"
          >
            <div className="flex flex-col items-start gap-4">{navLinks}</div>
            <div className="border-t border-[var(--byfpv-border)] pt-4">{languageSelector}</div>
            {comparisonBadge ? (
              <div className="border-t border-[var(--byfpv-border)] pt-4">
                {comparisonBadge}
              </div>
            ) : null}
            <div className="border-t border-[var(--byfpv-border)] pt-4">{mobileAuthStatus}</div>
          </div>
        </>
      ) : null}
    </nav>
  );
}
