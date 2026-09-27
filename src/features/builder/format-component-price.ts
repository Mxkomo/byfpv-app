/** Formats a known price. A missing price is not formatted here: callers
 * show their translated "unknown price" label (SpecValue.unknownPrice), so
 * no hard-coded French text can reach an English page. */
export function formatComponentPrice(priceCents: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(priceCents / 100);
}

/** Formats a price that may be unknown; `unknownLabel` is the caller's
 * translated SpecValue.unknownPrice (there is deliberately no default). */
export function formatNullableComponentPrice(
  priceCents: number | null,
  unknownLabel: string,
): string {
  return priceCents === null ? unknownLabel : formatComponentPrice(priceCents);
}
