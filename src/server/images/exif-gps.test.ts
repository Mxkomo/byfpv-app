import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { countExifGpsTags, hasExifGps } from "./exif-gps";

function image() {
  return sharp({ create: { width: 8, height: 8, channels: 3, background: "#000" } });
}

describe("hasExifGps", () => {
  it("detects GPS tags written by a camera (JPEG)", async () => {
    const jpeg = await image()
      .jpeg()
      .withExif({
        IFD0: { Make: "PhoneCam" },
        IFD3: {
          GPSLatitudeRef: "N",
          GPSLatitude: "48/1 51/1 24/1",
          GPSLongitudeRef: "E",
          GPSLongitude: "2/1 21/1 3/1",
        },
      })
      .toBuffer();

    const { exif } = await sharp(jpeg).metadata();

    expect(hasExifGps(exif)).toBe(true);
    expect(countExifGpsTags(exif)).toBeGreaterThanOrEqual(4);
  });

  it("does not flag EXIF without any GPS tag", async () => {
    const jpeg = await image()
      .jpeg()
      .withExif({ IFD0: { Make: "PhoneCam", Model: "No GPS" } })
      .toBuffer();

    const { exif } = await sharp(jpeg).metadata();

    expect(exif).toBeDefined();
    expect(hasExifGps(exif)).toBe(false);
  });

  it.each([
    ["undefined", undefined],
    ["empty buffer", Buffer.alloc(0)],
    ["garbage", Buffer.from("definitely not a TIFF header")],
    ["truncated TIFF header", Buffer.from("II*\0\xff\xff\xff\x7f", "binary")],
  ])("returns false for %s", (_label, exif) => {
    expect(hasExifGps(exif)).toBe(false);
  });
});
