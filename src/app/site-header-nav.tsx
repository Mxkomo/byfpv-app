"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { HeaderDisclosure } from "./header-disclosure";

export type SiteHeaderLink = { href: string; label: string };

const NAV_LINK_CLASSNAME =
  "whitespace-nowrap rounded-[10px] bg-[var(--byfpv-surface-raised)] px-3 py-2.5 text-sm font-semibold !text-[var(--byfpv-text)]";

const RESOURCE_ITEM_CLASSNAME =
  "block whitespace-nowrap rounded-[8px] px-3 py-2 text-sm font-medium !text-[var(--byfpv-text)] transition-colors hover:bg-[#333333] focus-visible:bg-[#333333] focus-visible:outline-none";

/** Header navigation: the main links, a "Resources" drop-down, then
 * language, comparison badge and account. The mobile menu shows the same
 * links in the same groups. */
export function SiteHeaderNav({
  primaryLinks,
  resourcesLabel,
  resourceLinks,
  comparisonBadge,
  desktopAuthStatus,
  mobileAuthStatus,
  languageSelector,
  mainNavLabel,
  openMenuLabel,
  closeMenuLabel,
}: {
  primaryLinks: readonly SiteHeaderLink[];
  resourcesLabel: string;
  resourceLinks: readonly SiteHeaderLink[];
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
      {/* Measured from 1024 to 1920 px, FR and EN, comparison badge shown:
          tighter gaps below xl (the account button is icon-only there). */}
      <div className="hidden min-w-0 items-center gap-4 lg:flex xl:gap-6">
        <div className="flex items-center gap-2 xl:gap-4">
          {primaryLinks.map((link) => (
            <Link key={link.href} href={link.href} className={NAV_LINK_CLASSNAME}>
              {link.label}
            </Link>
          ))}
          <HeaderDisclosure
            buttonContent={<span>{resourcesLabel}</span>}
            buttonClassName={`${NAV_LINK_CLASSNAME} flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)]`}
            panelClassName="absolute left-0 top-full z-30 mt-2 min-w-56 rounded-[12px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-2 shadow-lg shadow-black/40"
          >
            <ul>
              {resourceLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={RESOURCE_ITEM_CLASSNAME}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </HeaderDisclosure>
        </div>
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
            <div className="flex flex-col items-start gap-4">
              {primaryLinks.map((link) => (
                <Link key={link.href} href={link.href} className={NAV_LINK_CLASSNAME}>
                  {link.label}
                </Link>
              ))}
            </div>
            <div
              role="group"
              aria-labelledby="byfpv-mobile-resources-heading"
              className="flex flex-col items-start gap-3 border-t border-[var(--byfpv-border)] pt-4"
            >
              <p
                id="byfpv-mobile-resources-heading"
                className="text-xs font-bold uppercase tracking-wide !text-[var(--byfpv-muted)]"
              >
                {resourcesLabel}
              </p>
              {resourceLinks.map((link) => (
                <Link key={link.href} href={link.href} className={NAV_LINK_CLASSNAME}>
                  {link.label}
                </Link>
              ))}
            </div>
            <div className="border-t border-[var(--byfpv-border)] pt-4">{languageSelector}</div>
            {/* The badge renders nothing while the comparison is empty:
                hide its section rather than leave an empty band. */}
            <div className="border-t border-[var(--byfpv-border)] pt-4 empty:hidden">
              {comparisonBadge}
            </div>
            <div className="border-t border-[var(--byfpv-border)] pt-4">{mobileAuthStatus}</div>
          </div>
        </>
      ) : null}
    </nav>
  );
}
