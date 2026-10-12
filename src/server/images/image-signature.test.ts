import { describe, expect, it } from "vitest";
import { detectAcceptedImageFormat, looksLikeOtherImageFormat } from "./image-signature";

const bytes = (...values: Array<number | string>) =>
  Uint8Array.from(values.flatMap((value) => (typeof value === "string" ? [...value].map((char) => char.charCodeAt(0)) : [value])));

describe("image signatures", () => {
  it("recognizes JPEG, PNG and WebP from their first bytes only", () => {
    expect(detectAcceptedImageFormat(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpeg");
    expect(detectAcceptedImageFormat(bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("png");
    expect(detectAcceptedImageFormat(bytes("RIFF", 0, 0, 0, 0, "WEBPVP8 "))).toBe("webp");
  });

  it("refuses everything else, including look-alikes", () => {
    for (const input of [
      bytes("<svg xmlns='http://www.w3.org/2000/svg'/>"),
      bytes("GIF89a"),
      bytes("RIFF", 0, 0, 0, 0, "WAVEfmt "),
      bytes(0x89, "PNG"),
      bytes(0xff, 0xd8),
      bytes(),
      bytes("<html></html>"),
    ]) {
      expect(detectAcceptedImageFormat(input)).toBeNull();
    }
  });

  it("tells another image format (unsupported) from something that is not an image", () => {
    expect(looksLikeOtherImageFormat(bytes("GIF89a", 0, 0))).toBe(true);
    expect(looksLikeOtherImageFormat(bytes("II*", 0, 0, 0))).toBe(true);
    expect(looksLikeOtherImageFormat(bytes(0, 0, 0, 0x1c, "ftypavif"))).toBe(true);
    expect(looksLikeOtherImageFormat(bytes("  <?xml version='1.0'?><svg/>"))).toBe(true);
    expect(looksLikeOtherImageFormat(bytes("<html><script>alert(1)</script></html>"))).toBe(false);
    expect(looksLikeOtherImageFormat(bytes())).toBe(false);
  });
});
