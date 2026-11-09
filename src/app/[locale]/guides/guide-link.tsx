import { Link } from "../../../i18n/navigation";
import {
  findGuideById,
  getGuidePath,
  isGuideLocale,
} from "@/features/guides/guides";

/** A discreet link to a guide from the page it helps with (antenna category,
 * Builder antenna step). Label from the caller's translator, so it works in
 * server and client components alike. */
export function GuideLink({
  guideId,
  locale,
  label,
  className = "",
}: {
  guideId: string;
  locale: string;
  label: string;
  className?: string;
}) {
  const guide = findGuideById(guideId);
  if (!guide) return null;

  return (
    <Link
      href={getGuidePath(guide, isGuideLocale(locale) ? locale : "fr")}
      className={`inline-flex items-center gap-1.5 text-sm font-semibold !text-[var(--byfpv-accent-text)] underline-offset-4 hover:!underline ${className}`}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
        <path
          d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      {label}
    </Link>
  );
}
