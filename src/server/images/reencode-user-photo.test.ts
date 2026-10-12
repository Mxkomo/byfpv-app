import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { reencodeUserPhoto } from "./reencode-user-photo";

// EXIF tag 0x8825 = pointer to the GPS IFD, in either byte order.
function containsGpsIfdPointer(exif: Buffer | undefined) {
  return (
    exif !== undefined &&
    (exif.includes(Buffer.from([0x88, 0x25])) ||
      exif.includes(Buffer.from([0x25, 0x88])))
  );
}

function createImage(width: number, height: number) {
  return sharp({
    create: { width, height, channels: 3, background: "#e8520a" },
  });
}

async function createJpegWithGps() {
  return createImage(40, 30)
    .jpeg()
    .withExif({
      IFD0: { Make: "TestCam" },
      IFD3: {
        GPSLatitudeRef: "N",
        GPSLatitude: "48/1 51/1 24/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "2/1 21/1 3/1",
      },
    })
    .toBuffer();
}

describe("reencodeUserPhoto", () => {
  it("re-encodes a JPEG to WebP and drops all EXIF metadata, GPS included", async () => {
    const input = await createJpegWithGps();
    expect(containsGpsIfdPointer((await sharp(input).metadata()).exif)).toBe(true);

    const result = await reencodeUserPhoto(input);

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("unreachable");
    const output = await sharp(result.photo.data).metadata();
    expect(output.format).toBe("webp");
    expect(output.exif).toBeUndefined();
    expect(output.xmp).toBeUndefined();
    expect(result.photo).toMatchObject({
      contentType: "image/webp",
      extension: "webp",
    });
  });

  it("applies the EXIF orientation to the pixels before dropping it", async () => {
    // Orientation 6 = rotate 90° clockwise: a 40x30 image becomes 30x40.
    const rotated = await createImage(40, 30)
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(rotated).metadata()).orientation).toBe(6);

    const result = await reencodeUserPhoto(rotated);

    if (!result.ok) throw new Error("unreachable");
    const output = await sharp(result.photo.data).metadata();
    expect({ width: output.width, height: output.height }).toEqual({
      width: 30,
      height: 40,
    });
  });

  it.each([
    ["png", () => createImage(20, 20).png().toBuffer()],
    ["webp", () => createImage(20, 20).webp().toBuffer()],
  ])("accepts a real %s image", async (_format, create) => {
    const result = await reencodeUserPhoto(await create());

    expect(result.ok).toBe(true);
  });

  it("downscales the longest side to 2048 px without upscaling small images", async () => {
    const large = await reencodeUserPhoto(
      await createImage(4000, 1000).jpeg().toBuffer(),
    );
    const small = await reencodeUserPhoto(
      await createImage(300, 200).jpeg().toBuffer(),
    );

    if (!large.ok || !small.ok) throw new Error("unreachable");
    const largeMetadata = await sharp(large.photo.data).metadata();
    const smallMetadata = await sharp(small.photo.data).metadata();
    expect([largeMetadata.width, largeMetadata.height]).toEqual([2048, 512]);
    expect([smallMetadata.width, smallMetadata.height]).toEqual([300, 200]);
  });

  it.each([
    ["HTML renamed as an image", Buffer.from("<html><script>alert(1)</script></html>")],
    ["empty file", Buffer.alloc(0)],
    ["RIFF container that is not WebP", Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WAVEfmt ")])],
    ["PNG signature followed by garbage", Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from("not really a png"),
    ])],
  ])("rejects a file that is not really an image (%s)", async (_label, input) => {
    expect(await reencodeUserPhoto(input)).toEqual({
      ok: false,
      reason: "not-an-image",
    });
  });

  it("rejects a truncated JPEG", async () => {
    const jpeg = await createImage(200, 200).jpeg().toBuffer();

    const result = await reencodeUserPhoto(jpeg.subarray(0, jpeg.length / 2));

    expect(result).toEqual({ ok: false, reason: "not-an-image" });
  });

  it.each([
    [
      "SVG",
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>',
      ),
    ],
    [
      "SVG behind an XML declaration and blank lines",
      Buffer.from('\n\n<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'),
    ],
  ])("rejects a decodable but unsupported format (%s)", async (_label, input) => {
    expect(await reencodeUserPhoto(input)).toEqual({
      ok: false,
      reason: "unsupported-format",
    });
  });

  it("rejects a file whose content is not the format its signature announces", async () => {
    const webp = await createImage(20, 20).webp().toBuffer();
    // A PNG signature in front of WebP data: sharp would decode the WebP.
    const disguised = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), webp]);

    expect((await reencodeUserPhoto(disguised)).ok).toBe(false);
  });

  it("rejects a GIF", async () => {
    const gif = await createImage(10, 10).gif().toBuffer();

    expect(await reencodeUserPhoto(gif)).toEqual({
      ok: false,
      reason: "unsupported-format",
    });
  });
});
