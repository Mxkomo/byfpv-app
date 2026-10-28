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
