import type { MarketCountryCode } from "@/lib/market/market-context";
import { createMarketSelectorViewModel } from "@/lib/market/market-context";
import { changeMarketAction } from "./market-actions";
import { MarketReturnPathInput } from "./market-return-path-input";

export function MarketSelector({
  activeCountryCode,
  label = "Pays / Marché",
  returnTo,
  description,
}: {
  activeCountryCode: MarketCountryCode;
  label?: string;
  returnTo?: string;
  description?: string;
}) {
  const viewModel = createMarketSelectorViewModel(activeCountryCode);

  return (
    <form action={changeMarketAction} className="flex flex-col gap-2">
      {returnTo ? (
        <input type="hidden" name="returnTo" value={returnTo} />
      ) : (
        <MarketReturnPathInput />
      )}
      <label className="text-xs font-semibold uppercase text-zinc-500">
        {label}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          name="countryCode"
          defaultValue={viewModel.activeCountryCode}
          aria-label={label}
          className="min-h-10 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
        >
          {viewModel.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
        >
          Appliquer
        </button>
      </div>
      <p className="text-xs font-medium text-zinc-600">
        Marché sélectionné : {viewModel.activeLabel}
      </p>
      {description ? (
        <p className="max-w-md text-xs leading-5 text-zinc-600">{description}</p>
      ) : null}
    </form>
  );
}
