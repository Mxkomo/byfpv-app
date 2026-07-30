"use server";

// Compatibility export for callers outside the Review page. The only reachable
// publication action is the canonical one: it accepts identity/concurrency
// fields only, reloads technical data server-side and requires a current preview.
export {
  publishProviderProductFcEscStackCanonicalAction as publishProviderProductFcEscStackAction,
} from "./provider-product-fc-esc-stack-canonical-publication-action";
