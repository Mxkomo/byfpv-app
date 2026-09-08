/** Categories backed by a row in public.components. Publication/withdrawal
 * registries intentionally depend on this list, never on bundle products. */
export const PUBLIC_COMPONENT_ROUTE_SLUGS = [
  "frame",
  "propeller",
  "motor",
  "battery",
  "esc",
  "flight-controller",
  "radio-receiver",
  "video-transmitter",
  "gps-module",
  "buzzer",
  "fpv-camera",
  "video-antenna",
  "digital-vtx-system",
] as const;

/** Builder products include public components and native bundles. */
export const BUILDER_PRODUCT_ROUTE_SLUGS = [
  "frame",
  "propeller",
  "motor",
  "battery",
  "fc-esc-stack",
  "esc",
  "flight-controller",
  "radio-receiver",
  "video-transmitter",
  "gps-module",
  "buzzer",
  "fpv-camera",
  "video-antenna",
  "digital-vtx-system",
] as const;

/** Ordered slots rendered by the builder. Unlike publication routes, this
 * registry includes native bundle strategies. */
export const BUILDER_SELECTION_SLOT_SLUGS = [
  "frame",
  "propeller",
  "motor",
  "battery",
  "fc-esc-stack",
  "esc",
  "flight-controller",
  "radio-receiver",
  "video-transmitter",
  "gps-module",
  "buzzer",
  "fpv-camera",
  "video-antenna",
  "digital-vtx-system",
] as const satisfies readonly BuilderProductRouteSlug[];

export type BuilderSelectionSlotKey =
  | "frameId"
  | "propellerId"
  | "motorId"
  | "batteryId"
  | "fcEscStackId"
  | "escId"
  | "flightControllerId"
  | "radioReceiverId"
  | "videoTransmitterId"
  | "gpsModuleId"
  | "buzzerId"
  | "fpvCameraId"
  | "videoAntennaId"
  | "digitalVtxSystemId";

export type BuilderSelectionSlotConfig = {
  slug: BuilderProductRouteSlug;
  title: string;
  path: `/builder/select/${BuilderProductRouteSlug}`;
  position: number;
  selectionKey: BuilderSelectionSlotKey;
  group?: "electronics";
};

const BUILDER_SELECTION_SLOT_TITLES = [
  "Frame",
  "Hélice",
  "Moteur",
  "Batterie",
  "Stack FC + ESC",
  "ESC",
  "Contrôleur de vol",
  "Récepteur radio",
  "Émetteur vidéo",
  "Module GPS",
  "Buzzer",
  "Caméra FPV",
  "Antenne vidéo",
  "Système vidéo numérique",
] as const;

const BUILDER_SELECTION_SLOT_KEYS = [
  "frameId",
  "propellerId",
  "motorId",
  "batteryId",
  "fcEscStackId",
  "escId",
  "flightControllerId",
  "radioReceiverId",
  "videoTransmitterId",
  "gpsModuleId",
  "buzzerId",
  "fpvCameraId",
  "videoAntennaId",
  "digitalVtxSystemId",
] as const satisfies readonly BuilderSelectionSlotKey[];

/** Canonical, ordered dashboard configuration. It includes strategies which
 * are not backed by a public.components row, such as a FC + ESC bundle. */
export const BUILDER_SELECTION_SLOTS: BuilderSelectionSlotConfig[] =
  BUILDER_SELECTION_SLOT_SLUGS.map((slug, index) => ({
    slug,
    title: BUILDER_SELECTION_SLOT_TITLES[index],
    path: `/builder/select/${slug}`,
    position: index + 1,
    selectionKey: BUILDER_SELECTION_SLOT_KEYS[index],
    group:
      slug === "fc-esc-stack" || slug === "esc" || slug === "flight-controller"
        ? "electronics"
        : undefined,
  }));

/** @deprecated Use PUBLIC_COMPONENT_ROUTE_SLUGS for publication contracts. */
export const BUILDER_COMPONENT_ROUTE_SLUGS = PUBLIC_COMPONENT_ROUTE_SLUGS;

export type BuilderProductRouteSlug =
  (typeof BUILDER_PRODUCT_ROUTE_SLUGS)[number];

export type BuilderComponentRouteSlug =
  (typeof BUILDER_COMPONENT_ROUTE_SLUGS)[number];

export type BuilderProductRouteConfig = {
  slug: BuilderProductRouteSlug;
  title: string;
  path: `/builder/select/${BuilderProductRouteSlug}`;
};

export const BUILDER_PRODUCT_ROUTES: BuilderProductRouteConfig[] =
  BUILDER_SELECTION_SLOTS.map(({ slug, title, path }) => ({
    slug,
    title,
    path,
  }));

export type BuilderComponentRouteConfig = {
  slug: BuilderComponentRouteSlug;
  title: string;
  position: number;
  path: `/builder/select/${BuilderComponentRouteSlug}`;
};

const BUILDER_COMPONENT_TITLES = [
  "Frame",
  "Hélice",
  "Moteur",
  "Batterie",
  "ESC",
  "Contrôleur de vol",
  "Récepteur radio",
  "Émetteur vidéo",
  "Module GPS",
  "Buzzer",
  "Caméra FPV",
  "Antenne vidéo",
  "Système vidéo numérique",
] as const satisfies readonly string[];

export const BUILDER_COMPONENT_ROUTES: BuilderComponentRouteConfig[] =
  BUILDER_COMPONENT_ROUTE_SLUGS.map((slug, index) => ({
    slug,
    title: BUILDER_COMPONENT_TITLES[index],
    position: index + 1,
    path: `/builder/select/${slug}`,
  }));

export const BUILDER_COMPONENT_SELECTION_PATHS = BUILDER_COMPONENT_ROUTES.map(
  (route) => route.path,
);

export function isBuilderComponentRouteSlug(
  slug: string,
): slug is BuilderComponentRouteSlug {
  return BUILDER_COMPONENT_ROUTE_SLUGS.includes(
    slug as BuilderComponentRouteSlug,
  );
}

export function getBuilderComponentRoute(slug: string) {
  return BUILDER_COMPONENT_ROUTES.find((route) => route.slug === slug);
}

export function isBuilderProductRouteSlug(
  slug: string,
): slug is BuilderProductRouteSlug {
  return BUILDER_PRODUCT_ROUTE_SLUGS.includes(slug as BuilderProductRouteSlug);
}

export function getBuilderProductRoute(slug: string) {
  return BUILDER_PRODUCT_ROUTES.find((route) => route.slug === slug);
}
