const MAX_PROVIDER_PRODUCT_IMAGE_URLS = 8;

export function normalizeProviderProductHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const candidate = value.trim();

  if (!candidate) {
    return null;
  }

  try {
    const url = new URL(candidate);

    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

export function selectProviderProductSupplierUrl({
  affiliateUrl,
  productUrl,
  snapshotProductUrl,
}: {
  affiliateUrl: unknown;
  productUrl: unknown;
  snapshotProductUrl?: unknown;
}) {
  return (
    normalizeProviderProductHttpUrl(affiliateUrl) ??
    normalizeProviderProductHttpUrl(productUrl) ??
    normalizeProviderProductHttpUrl(snapshotProductUrl)
  );
}

function pushImageUrl(urls: string[], seen: Set<string>, value: unknown) {
  const url = normalizeProviderProductHttpUrl(value);

  if (!url || seen.has(url) || urls.length >= MAX_PROVIDER_PRODUCT_IMAGE_URLS) {
    return;
  }

  seen.add(url);
  urls.push(url);
}

export function normalizeProviderProductImageUrls({
  mainImageUrl,
  snapshotMainImageUrl,
  snapshotSmallImageUrls,
}: {
  mainImageUrl: unknown;
  snapshotMainImageUrl?: unknown;
  snapshotSmallImageUrls?: unknown;
}) {
  const urls: string[] = [];
  const seen = new Set<string>();

  pushImageUrl(urls, seen, mainImageUrl);
  pushImageUrl(urls, seen, snapshotMainImageUrl);

  if (Array.isArray(snapshotSmallImageUrls)) {
    for (const imageUrl of snapshotSmallImageUrls) {
      pushImageUrl(urls, seen, imageUrl);
    }
  }

  return urls;
}
