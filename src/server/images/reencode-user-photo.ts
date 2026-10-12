import sharp from "./guarded-sharp";
import { detectAcceptedImageFormat, looksLikeOtherImageFormat } from "./image-signature";

// Formats accepted on input — checked against the decoded content, never
// the MIME type or extension declared by the client.
const ACCEPTED_INPUT_FORMATS = new Set(["jpeg", "png", "webp"]);

// Longest side kept for a stored photo: plenty for the largest display on
// the site (full-width post gallery), and bounds storage/bandwidth.
const MAX_PHOTO_DIMENSION_PX = 2048;

// Guard against decompression bombs (a tiny file declaring a huge canvas):
// 50 MP covers every current phone sensor.
const MAX_INPUT_PIXELS = 50_000_000;

export type ReencodedUserPhoto = {
  data: Buffer;
  contentType: "image/webp";
  extension: "webp";
};

export type ReencodeUserPhotoResult =
  | { ok: true; photo: ReencodedUserPhoto }
  | { ok: false; reason: "not-an-image" | "unsupported-format" };

/**
 * Re-encodes an uploaded photo to WebP before it is stored:
 * - the first bytes must be a JPEG, PNG or WebP signature: anything else
 *   (SVG, GIF, HTML renamed .png…) is rejected before sharp sees it;
 * - the content must then really decode as that format (a truncated file, a
 *   signature followed by garbage, etc. are rejected) — and sharp itself
 *   only has the JPEG/PNG/WebP decoders (guarded-sharp.ts);
 * - EXIF orientation is applied to the pixels, then ALL metadata (EXIF
 *   including GPS, XMP, IPTC, ICC comments) is dropped — sharp writes no
 *   metadata unless explicitly asked to;
 * - the image is downscaled to MAX_PHOTO_DIMENSION_PX on its longest side
 *   (never upscaled), and only the first frame of an animated image is kept.
 */
export async function reencodeUserPhoto(
  input: ArrayBuffer | Uint8Array,
): Promise<ReencodeUserPhotoResult> {
  const buffer = Buffer.from(
    input instanceof Uint8Array ? input : new Uint8Array(input),
  );

  const signature = detectAcceptedImageFormat(buffer);
  if (!signature) {
    return { ok: false, reason: looksLikeOtherImageFormat(buffer) ? "unsupported-format" : "not-an-image" };
  }

  let format: string | undefined;

  try {
    ({ format } = await sharp(buffer, {
      failOn: "error",
      limitInputPixels: MAX_INPUT_PIXELS,
    }).metadata());
  } catch {
    return { ok: false, reason: "not-an-image" };
  }

  // The decoded format must be the one the signature announced.
  if (!format || !ACCEPTED_INPUT_FORMATS.has(format) || format !== signature) {
    return { ok: false, reason: "unsupported-format" };
  }

  try {
    const data = await sharp(buffer, {
      failOn: "error",
      limitInputPixels: MAX_INPUT_PIXELS,
    })
      .rotate()
      .resize({
        width: MAX_PHOTO_DIMENSION_PX,
        height: MAX_PHOTO_DIMENSION_PX,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();

    return {
      ok: true,
      photo: { data, contentType: "image/webp", extension: "webp" },
    };
  } catch {
    // Header decoded but pixel data is corrupt/truncated.
    return { ok: false, reason: "not-an-image" };
  }
}
