export function formatComponentPrice(priceCents: number | null): string {
  if (priceCents === null) {
    return "Prix inconnu";
  }

  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(priceCents / 100);
}
