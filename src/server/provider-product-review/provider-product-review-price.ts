export type ProviderProductReviewPrice = {
  amount: string;
  currency: string;
};

const PRICE_AMOUNT_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;
const PRICE_CURRENCY_PATTERN = /^[A-Z]{3}$/;

export function normalizeProviderProductReviewPriceAmount(
  value: unknown,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const amount = value.trim();

  if (!PRICE_AMOUNT_PATTERN.test(amount)) {
    return null;
  }

  return amount;
}

export function normalizeProviderProductReviewPriceCurrency(
  value: unknown,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const currency = value.trim().toUpperCase();

  return PRICE_CURRENCY_PATTERN.test(currency) ? currency : null;
}

export function normalizeProviderProductReviewPrice({
  amount,
  currency,
}: {
  amount: unknown;
  currency: unknown;
}): ProviderProductReviewPrice | null {
  const normalizedAmount = normalizeProviderProductReviewPriceAmount(amount);
  const normalizedCurrency = normalizeProviderProductReviewPriceCurrency(currency);

  if (!normalizedAmount || !normalizedCurrency) {
    return null;
  }

  return {
    amount: normalizedAmount,
    currency: normalizedCurrency,
  };
}

export function formatProviderProductReviewPrice(
  price: ProviderProductReviewPrice | null,
) {
  if (!price) {
    return "Prix non disponible";
  }

  const numericAmount = Number(price.amount);

  if (!Number.isFinite(numericAmount)) {
    return `${price.amount} ${price.currency}`;
  }

  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: price.currency,
    }).format(numericAmount);
  } catch {
    return `${price.amount} ${price.currency}`;
  }
}
