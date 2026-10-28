import { Link } from "../i18n/navigation";

/** The "how the price comparison works" page (art. D111-7 of the French
 * consumer code): ranking criteria, merchant remuneration, update frequency.
 * Same path in every locale, like the other legal pages. */
export const COMPARATOR_METHOD_PATH = "/fonctionnement-comparateur";

/** Link to the comparator page, shown next to every block of offers. The
 * label comes from the caller's translator (ComparatorMethod.linkLabel), so
 * this works in server and client components alike. */
export function ComparatorMethodLink({
  label,
  className = "",
}: {
  label: string;
  className?: string;
}) {
  return (
    <Link
      href={COMPARATOR_METHOD_PATH}
      className={`text-xs font-semibold text-[var(--byfpv-muted)] underline underline-offset-4 hover:text-[var(--byfpv-text)] ${className}`}
    >
      {label}
    </Link>
  );
}
