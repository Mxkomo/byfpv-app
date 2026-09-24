"use client";

import { useBuilderComparisonSelection } from "./[locale]/builder/builder-comparison-selection-provider";
import { getLocalizedPathname } from "../i18n/pathnames";

function CompareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M8 4v13m0 0-3-3m3 3 3-3M16 20V7m0 0 3 3m-3-3-3 3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Site-wide comparison cart indicator: rendered in the root layout's
 * header (outside NextIntlClientProvider, see src/app/layout.tsx), so
 * `locale` and `ariaLabel` come in as plain props from a server
 * getTranslations()/getLocale() call rather than next-intl's client
 * hooks — same pattern as the footer and account menu. Reads the
 * comparison selection from BuilderComparisonSelectionProvider, which
 * now also wraps the root layout so this badge (and /components) can see
 * it, not just pages under /builder.
 */
export function ComparisonCartBadge({
  locale,
  ariaLabels,
}: {
  locale: string;
  /** Pre-translated aria-label for each possible count, indexed from 0
   * (ariaLabels[0] is the label for count === 1) — see the comment in
   * src/app/layout.tsx for why this isn't a translator function. */
  ariaLabels: readonly string[];
}) {
  const { count, isReady, comparisonPath } = useBuilderComparisonSelection();

  if (!isReady || count === 0) {
    return null;
  }

  return (
    <a
      href={getLocalizedPathname(locale, comparisonPath)}
      aria-label={ariaLabels[count - 1] ?? ariaLabels[ariaLabels.length - 1]}
      className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)]"
    >
      <CompareIcon />
      <span
        aria-hidden="true"
        className="absolute -right-1.5 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[var(--byfpv-accent)] px-1 text-[10px] font-bold leading-none text-[var(--byfpv-bg)]"
      >
        {count}
      </span>
    </a>
  );
}
