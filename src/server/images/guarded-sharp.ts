// The only way the application imports sharp (eslint: no-restricted-imports).
// Loading this module restricts libvips, for the whole process, to the three
// decoders the site needs: JPEG, PNG and WebP. Every other loader (SVG via
// librsvg, PDF, GIF, TIFF, HEIF/AVIF, JPEG XL, ImageMagick…) is blocked, so a
// file that slips past a format check still never reaches their parsers
// (librsvg CVE-2026-96889, fixed in sharp 0.35.5, is the reason this exists).
// Also loaded at server start (src/instrumentation.ts), which covers Next's
// own image optimizer in the same process. Encoders are not affected.

import sharp from "sharp";

export const ALLOWED_SHARP_LOADERS = [
  "VipsForeignLoadJpegFile",
  "VipsForeignLoadJpegBuffer",
  "VipsForeignLoadJpegSource",
  "VipsForeignLoadPngFile",
  "VipsForeignLoadPngBuffer",
  "VipsForeignLoadPngSource",
  "VipsForeignLoadWebpFile",
  "VipsForeignLoadWebpBuffer",
  "VipsForeignLoadWebpSource",
] as const;

declare global {
  var byfpvSharpDecodersRestricted: boolean | undefined;
}

/** Idempotent: block every libvips loader, then allow JPEG, PNG and WebP. */
export function restrictSharpDecoders() {
  if (globalThis.byfpvSharpDecodersRestricted) return;
  sharp.block({ operation: ["VipsForeignLoad"] });
  sharp.unblock({ operation: [...ALLOWED_SHARP_LOADERS] });
  globalThis.byfpvSharpDecodersRestricted = true;
}

restrictSharpDecoders();

export default sharp;
