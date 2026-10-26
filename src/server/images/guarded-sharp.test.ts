import type { Sharp } from "sharp";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sharp from "./guarded-sharp";

const pixels = () => sharp({ create: { width: 8, height: 8, channels: 3, background: "#e8520a" } });

describe("guarded sharp: only the JPEG, PNG and WebP decoders (+ SVG buffers for next/og)", () => {
  it("still decodes JPEG, PNG and WebP", async () => {
    for (const encode of [(image: Sharp) => image.jpeg(), (image: Sharp) => image.png(), (image: Sharp) => image.webp()]) {
      const encoded = await encode(pixels()).toBuffer();
      await expect(sharp(encoded).resize(4).toBuffer()).resolves.toBeInstanceOf(Buffer);
    }
  });

  it("never hands a GIF, TIFF or AVIF to its decoder", async () => {
    const inputs = [
      await pixels().gif().toBuffer(),
      await pixels().tiff().toBuffer(),
      await pixels().avif().toBuffer(),
    ];
    for (const input of inputs) {
      await expect(sharp(input).metadata()).rejects.toThrow(/unsupported image format/);
    }
  });

  it("decodes an SVG from memory only — what next/og hands it to render share cards", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>';
    // next/og: sharp(new TextEncoder().encode(svg)).png()
    const png = await sharp(new TextEncoder().encode(svg)).png().toBuffer();
    expect((await sharp(png).metadata()).format).toBe("png");

    // From a file, the SVG loader stays blocked.
    const directory = await mkdtemp(join(tmpdir(), "guarded-sharp-"));
    const file = join(directory, "image.svg");
    await writeFile(file, svg);
    try {
      await expect(sharp(file).metadata()).rejects.toThrow(/unsupported image format|not a known file format/);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("keeps building images from raw pixels and encoding them", async () => {
    const jpeg = await sharp(Buffer.alloc(48, 128), { raw: { width: 4, height: 4, channels: 3 } }).jpeg().toBuffer();
    expect((await sharp(jpeg).metadata()).format).toBe("jpeg");
  });
});
