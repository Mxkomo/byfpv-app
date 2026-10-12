// Image format from the first bytes ("magic numbers"), before any decoder
// runs: sharp/libvips is only ever handed bytes that already look like one
// of the formats the site accepts. The declared MIME type and file name are
// never trusted.

export type AcceptedImageFormat = "jpeg" | "png" | "webp";

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0) {
  return bytes.length >= offset + signature.length && signature.every((byte, index) => bytes[offset + index] === byte);
}

function ascii(bytes: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...bytes.subarray(start, end));
}

/** JPEG, PNG or WebP (RIFF container whose form type is "WEBP"), else null. */
export function detectAcceptedImageFormat(bytes: Uint8Array): AcceptedImageFormat | null {
  if (startsWith(bytes, JPEG)) return "jpeg";
  if (startsWith(bytes, PNG)) return "png";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "webp";
  return null;
}

/**
 * Another image format the site refuses (GIF, TIFF, BMP, HEIC/AVIF, SVG…):
 * only used to tell the user "format not supported" rather than "not an
 * image". Never decoded either way.
 */
export function looksLikeOtherImageFormat(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  const head = ascii(bytes, 0, Math.min(bytes.length, 12));
  if (head.startsWith("GIF8") || head.startsWith("BM")) return true;
  if (head.startsWith("II*\0") || head.startsWith("MM\0*")) return true;
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === "ftyp") return true;
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(0, 512)).trimStart().toLowerCase();
  return text.startsWith("<svg") || (text.startsWith("<?xml") && text.includes("<svg"));
}
