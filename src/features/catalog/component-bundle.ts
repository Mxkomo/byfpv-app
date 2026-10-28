import type { EscSpecifications } from "./esc-specifications";
import type { FlightControllerSpecifications } from "./flight-controller-specifications";

export const COMPONENT_BUNDLE_TYPES = ["fc-esc-stack"] as const;

export type ComponentBundleType = (typeof COMPONENT_BUNDLE_TYPES)[number];

export const COMPONENT_BUNDLE_INTEGRATION_MODES = [
  "two-board-stack",
  "aio",
] as const;

export type ComponentBundleIntegrationMode =
  (typeof COMPONENT_BUNDLE_INTEGRATION_MODES)[number];

export const COMPONENT_BUNDLE_CATALOG_STATUSES = [
  "active",
  "withdrawn",
] as const;

export type ComponentBundleCatalogStatus =
  (typeof COMPONENT_BUNDLE_CATALOG_STATUSES)[number];

export const COMPONENT_BUNDLE_ITEM_ROLES = [
  "flight-controller",
  "esc",
] as const;

export type ComponentBundleItemRole =
  (typeof COMPONENT_BUNDLE_ITEM_ROLES)[number];

/** Extra items an AIO bundle (integration_mode 'aio') may carry, at most one
 * of each: the receiver and the VTX soldered onto a whoop AIO board. A
 * two-board stack never has them (enforced by the database). */
export const COMPONENT_BUNDLE_AIO_ITEM_ROLES = [
  "radio-receiver",
  "video-transmitter",
] as const;

export type ComponentBundleAioItemRole =
  (typeof COMPONENT_BUNDLE_AIO_ITEM_ROLES)[number];

type ComponentBundleItemSpecifications = Readonly<{
  "flight-controller": FlightControllerSpecifications;
  esc: EscSpecifications;
}>;

export type ComponentBundle = Readonly<{
  id: string;
  bundleType: ComponentBundleType;
  integrationMode: ComponentBundleIntegrationMode;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  mountPatternMm: string;
  fcEscConnection: string;
  stackHeightMm: number | null;
  totalWeightGrams: number;
  catalogStatus: ComponentBundleCatalogStatus;
  withdrawnAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}>;

export type ComponentBundleItemForRole<
  TRole extends ComponentBundleItemRole,
> = Readonly<{
  bundleId: string;
  role: TRole;
  specifications: ComponentBundleItemSpecifications[TRole];
  createdAt: Date;
  updatedAt: Date;
}>;

export type ComponentBundleItem = {
  [TRole in ComponentBundleItemRole]: ComponentBundleItemForRole<TRole>;
}[ComponentBundleItemRole];

export type FcEscStackBundle = Readonly<
  Omit<ComponentBundle, "bundleType"> & {
    bundleType: "fc-esc-stack";
    items: Readonly<{
      flightController: ComponentBundleItemForRole<"flight-controller">;
      esc: ComponentBundleItemForRole<"esc">;
    }>;
  }
>;

export type ComponentBundleMembership = Readonly<{
  bundleId: string;
  bundleSlug: string;
  bundleBrand: string;
  bundleModel: string;
  role: ComponentBundleItemRole;
  counterpartId: string;
  totalWeightGrams: number;
  priceCents: number | null;
  market: string;
  currency: string;
  catalogStatus: ComponentBundleCatalogStatus;
}>;
