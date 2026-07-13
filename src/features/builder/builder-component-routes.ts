export const BUILDER_COMPONENT_ROUTE_SLUGS = [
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
] as const;

export type BuilderComponentRouteSlug =
  (typeof BUILDER_COMPONENT_ROUTE_SLUGS)[number];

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
