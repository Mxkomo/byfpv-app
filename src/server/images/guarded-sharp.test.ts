import type { Sharp } from "sharp";
import { describe, expect, it } from "vitest";
import sharp from "./guarded-sharp";

const pixels = () => sharp({ create: { width: 8, height: 8, channels: 3, background: "#e8520a" } });

describe("guarded sharp: only the JPEG, PNG and WebP decoders", () => {
  it("still decodes JPEG, PNG and WebP", async () => {
    for (const encode of [(image: Sharp) => image.jpeg(), (image: Sharp) => image.png(), (image: Sharp) => image.webp()]) {
      const encoded = await encode(pixels()).toBuffer();
      await expect(sharp(encoded).resize(4).toBuffer()).resolves.toBeInstanceOf(Buffer);
    }
  });

  it("never hands an SVG, GIF, TIFF or AVIF to its decoder", async () => {
    const inputs = [
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'),
      await pixels().gif().toBuffer(),
      await pixels().tiff().toBuffer(),
      await pixels().avif().toBuffer(),
    ];
    for (const input of inputs) {
      await expect(sharp(input).metadata()).rejects.toThrow(/unsupported image format/);
    }
  });

  it("keeps building images from raw pixels and encoding them", async () => {
    const jpeg = await sharp(Buffer.alloc(48, 128), { raw: { width: 4, height: 4, channels: 3 } }).jpeg().toBuffer();
    expect((await sharp(jpeg).metadata()).format).toBe("jpeg");
  });
});
