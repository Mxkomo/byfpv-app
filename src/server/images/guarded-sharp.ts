// The only way the application imports sharp (eslint: no-restricted-imports).
// Loading this module restricts libvips, for the whole process, to the
// decoders the site needs: JPEG, PNG and WebP, plus SVG from an in-memory
// buffer (see below). Every other loader (SVG from a file or a stream, PDF,
// GIF, TIFF, HEIF/AVIF, JPEG XL, ImageMagick…) is blocked, so a file that
// slips past a format check still never reaches their parsers (librsvg
// CVE-2026-96889, fixed in sharp 0.35.5, is the reason this exists).
// Also loaded at server start (src/instrumentation.ts), which covers Next's
// own image optimizer in the same process. Encoders are not affected.
//
// Why VipsForeignLoadSvgBuffer stays allowed: next/og (@vercel/og) turns
// every Open Graph image into PNG with `sharp(svgBuffer).png()` whenever
// sharp is importable, with no way to force its resvg-wasm fallback — with
// this loader blocked, every opengraph-image route answered 500 in
// production (share cards gone on Reddit, Discord…). That SVG is generated
// by the site itself (Satori, from our own JSX). Untrusted bytes never get
// there as SVG: user uploads and stored photos are checked by their first
// bytes (src/server/images/image-signature.ts) before sharp sees them, remote
// images for share cards likewise (JPEG/PNG/WebP only, share-card-image.tsx),
// and next/image refuses SVG (dangerouslyAllowSVG is off). The librsvg flaw
// itself is fixed in sharp 0.35.5; this keeps the attack surface to that
// one generated input.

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
  // next/og's own generated SVG only — see the header comment.
  "VipsForeignLoadSvgBuffer",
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
