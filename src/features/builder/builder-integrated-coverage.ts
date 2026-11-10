import type { CatalogFcEscStack } from "../catalog/get-fc-esc-stacks";
import type { CatalogVideoTransmitter } from "../catalog/video-transmitter-catalog";
import {
  isTinywhoopFrameClass,
  type FrameClass,
} from "../catalog/frame-specifications";

// Builder steps a selected part takes over, beyond the digital video system
// (see isReplacedByDigitalVtxSystem in builder-result.ts):
// - a whoop AIO (an 'aio' bundle) carrying an integrated receiver and/or VTX
//   covers the radio-receiver / video-transmitter steps, and the antenna
//   step when its antenna comes soldered on;
// - an analog camera + VTX combo (video-transmitter.includes_camera) covers
//   the camera step.
// And steps a frame class hides: a 1S tinywhoop carries no GPS or buzzer.

export type BuilderAioCoveredSlug =
  | "radio-receiver"
  | "video-transmitter"
  | "video-antenna";

type AioStack = Pick<
  CatalogFcEscStack,
  "integrationMode" | "integratedRadioReceiver" | "integratedVideoTransmitter"
>;

export function getAioCoveredSlugs(
  stack: AioStack | null | undefined,
): ReadonlySet<BuilderAioCoveredSlug> {
  const covered = new Set<BuilderAioCoveredSlug>();
  if (!stack || stack.integrationMode !== "aio") return covered;
  if (stack.integratedRadioReceiver) covered.add("radio-receiver");
  if (stack.integratedVideoTransmitter) {
    covered.add("video-transmitter");
    if (stack.integratedVideoTransmitter.includes_antenna) covered.add("video-antenna");
  }
  return covered;
}

export function isSlugCoveredByAio(
  slug: string,
  stack: AioStack | null | undefined,
): boolean {
  return getAioCoveredSlugs(stack).has(slug as BuilderAioCoveredSlug);
}

export function isAioBundle(
  stack: Pick<CatalogFcEscStack, "integrationMode"> | null | undefined,
): boolean {
  return stack?.integrationMode === "aio";
}

/** Optional steps a frame class hides from the Builder. Null class (every
 * frame before the tinywhoop segment): nothing hidden. */
const HIDDEN_SLUGS_BY_TINYWHOOP = new Set(["gps-module", "buzzer"]);

export function isSlugHiddenForFrameClass(
  slug: string,
  frameClass: FrameClass | null | undefined,
): boolean {
  return isTinywhoopFrameClass(frameClass) && HIDDEN_SLUGS_BY_TINYWHOOP.has(slug);
}

/**
 * The AIO's integrated VTX as a catalog VTX, so the camera and antenna
 * steps (and their rules, which read video_system, frequency_band and
 * antenna_connector) can check against it. Everything the integrated
 * specs don't carry stays null: never a guessed value.
 */
export function createIntegratedVideoTransmitter(
  stack: Pick<
    CatalogFcEscStack,
    "id" | "brand" | "model" | "slug" | "integrationMode" | "integratedVideoTransmitter"
  >,
): CatalogVideoTransmitter | undefined {
  const integrated = stack.integratedVideoTransmitter;
  if (stack.integrationMode !== "aio" || !integrated) return undefined;
  return {
    id: `bundle:${stack.id}:video-transmitter`,
    brand: stack.brand,
    model: stack.model,
    slug: stack.slug,
    description: null,
    imageUrl: null,
    priceCents: null,
    specifications: {
      includes_camera: null,
      transmitter_type: "integrated",
      video_system: integrated.video_system,
      video_ecosystem: integrated.video_ecosystem ?? null,
      frequency_band: integrated.frequency_band,
      channel_count: null,
      min_battery_cells: null,
      max_battery_cells: null,
      power_source: null,
      max_output_power_mw: integrated.max_output_power_mw,
      fc_connection: null,
      uart_count_required: null,
      antenna_connector: integrated.antenna_connector,
      pit_mode_supported: null,
      microphone_supported: null,
      vtx_weight_grams: null,
    },
  };
}
