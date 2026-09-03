import { getTranslations } from "next-intl/server";
import type { MarketCountryCode } from "@/lib/market/market-context";
import { createMarketSelectorViewModel } from "@/lib/market/market-context";
import { changeMarketAction } from "./market-actions";
import { MarketReturnPathInput } from "./market-return-path-input";

export async function MarketSelector({
  activeCountryCode,
  label,
  returnTo,
  description,
  countryCodes,
}: {
  activeCountryCode: MarketCountryCode;
  label?: string;
  returnTo?: string;
  description?: string;
  countryCodes?: readonly MarketCountryCode[];
}) {
  const t = await getTranslations("MarketSelector");
  const resolvedLabel = label ?? t("defaultLabel");
  const viewModel = createMarketSelectorViewModel(activeCountryCode, {
    countryCodes,
  });

  return (
    <form action={changeMarketAction} className="flex flex-col gap-2">
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : (
        <MarketReturnPathInput />
      )}
      <label className="text-xs font-semibold uppercase text-[var(--byfpv-muted)]">
        {resolvedLabel}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          name="countryCode"
          defaultValue={viewModel.activeCountryCode}
          aria-label={resolvedLabel}
          className="min-h-10 rounded-[10px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-3 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none"
        >
          {viewModel.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none hover:bg-[var(--byfpv-surface-raised)]"
        >
          {t("apply")}
        </button>
      </div>
      <p className="text-xs font-medium text-[var(--byfpv-muted)]">
        {t("selectedLabel", { label: viewModel.activeLabel })}
      </p>
      {description ? (
        <p className="max-w-md text-xs leading-5 text-[var(--byfpv-muted)]">{description}</p>
      ) : null}
    </form>
  );
}
