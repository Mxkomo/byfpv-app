import type { MarketCountryCode } from "@/lib/market/market-context";
import { getSupportedMarketLabel } from "@/lib/market/market-context";
import { MarketSelector } from "./market-selector";

export function MarketSelectorMenu({
  activeCountryCode,
}: {
  activeCountryCode: MarketCountryCode;
}) {
  return (
    <details className="group relative">
      <summary
        aria-label={`Marché : ${getSupportedMarketLabel(activeCountryCode)}. Changer de marché.`}
        className="flex min-h-10 min-w-10 cursor-pointer list-none items-center justify-center rounded-full text-[var(--byfpv-muted)] outline-none hover:bg-[var(--byfpv-surface-raised)] hover:text-[var(--byfpv-text)] focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)] [&::-webkit-details-marker]:hidden"
      >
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
      </summary>
      <div className="absolute right-0 top-full z-20 mt-2 w-72 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 shadow-lg">
        <MarketSelector activeCountryCode={activeCountryCode} />
      </div>
    </details>
  );
}
