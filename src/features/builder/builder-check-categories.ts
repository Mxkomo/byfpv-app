// Category-pair names for each compatibility check id, resolved via
// Builder.categories at render time. Kept here rather than in
// builder-result.ts (which still returns a French check.label used as a
// fallback) to avoid touching that heavily-tested core module for a purely
// cosmetic label — see project_byfpv-i18n-translation-rollout memory.
export const CHECK_ID_CATEGORY_SLUGS: Record<string, string[]> = {
  "frame-propeller": ["frame", "propeller"],
  "frame-motor": ["frame", "motor"],
  "motor-propeller": ["motor", "propeller"],
  "motor-battery": ["motor", "battery"],
  "frame-duct-propeller": ["frame", "propeller"],
  "motor-shaft-propeller": ["motor", "propeller"],
  "frame-fc-esc-stack": ["frame", "fc-esc-stack"],
  "frame-flight-controller": ["frame", "flight-controller"],
  "battery-connector-fc-esc-stack": ["battery", "fc-esc-stack"],
  "battery-connector": ["battery", "esc", "flight-controller"],
  "frame-fpv-camera": ["frame", "fpv-camera"],
  "battery-fc-esc-stack": ["battery", "fc-esc-stack"],
  "battery-esc": ["battery", "esc"],
  "battery-flight-controller": ["battery", "flight-controller"],
  "esc-flight-controller": ["esc", "flight-controller"],
  "flight-controller-radio-receiver": ["flight-controller", "radio-receiver"],
  "battery-video-transmitter": ["battery", "video-transmitter"],
  "flight-controller-radio-receiver-video-transmitter": [
    "flight-controller",
    "radio-receiver",
    "video-transmitter",
  ],
  "flight-controller-radio-receiver-video-transmitter-gps-module": [
    "flight-controller",
    "radio-receiver",
    "video-transmitter",
    "gps-module",
  ],
  "video-transmitter-fpv-camera": ["video-transmitter", "fpv-camera"],
  "video-transmitter-video-antenna": ["video-transmitter", "video-antenna"],
};

/** What a check compares, when two checks share the same category pair
 * (frame-propeller and frame-duct-propeller are both "Frame - Hélice"):
 * shown in brackets after the pair, from Builder.categories.aspects. */
export const CHECK_ID_ASPECT: Record<string, "duct" | "shaft" | "plug" | "mount"> = {
  "frame-duct-propeller": "duct",
  "motor-shaft-propeller": "shaft",
  "battery-connector-fc-esc-stack": "plug",
  "battery-connector": "plug",
  "frame-fc-esc-stack": "mount",
  "frame-flight-controller": "mount",
};

/** "Frame - Hélice (conduits)": the check's category pair, plus its aspect
 * when it has one; null for a check id without categories. */
export function formatCheckCategoryLabel(
  checkId: string,
  tCategories: (key: string) => string,
): string | null {
  const categories = CHECK_ID_CATEGORY_SLUGS[checkId];
  if (!categories || categories.length === 0) return null;
  const pair = categories.map((slug) => tCategories(slug)).join(" - ");
  const aspect = CHECK_ID_ASPECT[checkId];
  return aspect ? `${pair} (${tCategories(`aspects.${aspect}`)})` : pair;
}
