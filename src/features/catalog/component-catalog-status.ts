export const PUBLIC_COMPONENT_CATALOG_STATUSES = [
  "active",
  "withdrawn",
] as const;

export type PublicComponentCatalogStatus =
  (typeof PUBLIC_COMPONENT_CATALOG_STATUSES)[number];

export function isPublicComponentCatalogStatus(
  value: string,
): value is PublicComponentCatalogStatus {
  return PUBLIC_COMPONENT_CATALOG_STATUSES.includes(
    value as PublicComponentCatalogStatus,
  );
}
