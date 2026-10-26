/** How many of each part one quad needs. Kept apart from builder-result.ts so
 * the public offer module (which builder-result.ts imports) can tell a
 * propeller or motor offer — bought for four units — from a single-part one
 * without a circular import. */
export const BUILDER_RESULT_QUANTITIES = {
  frame: 1,
  propeller: 4,
  motor: 4,
  battery: 1,
  "fc-esc-stack": 1,
  esc: 1,
  "flight-controller": 1,
  "radio-receiver": 1,
  "video-transmitter": 1,
  "gps-module": 1,
  buzzer: 1,
  "fpv-camera": 1,
  "video-antenna": 1,
  "digital-vtx-system": 1,
} as const;

export type BuilderQuantityCategorySlug = keyof typeof BUILDER_RESULT_QUANTITIES;

/** Units a build needs from one catalog category; 1 for anything unknown (a
 * withdrawn target whose category RLS no longer returns). */
export function getBuilderRequiredUnitCount(categorySlug: string | null | undefined) {
  return categorySlug && categorySlug in BUILDER_RESULT_QUANTITIES
    ? BUILDER_RESULT_QUANTITIES[categorySlug as BuilderQuantityCategorySlug]
    : 1;
}
