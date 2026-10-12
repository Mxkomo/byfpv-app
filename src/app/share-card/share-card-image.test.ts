import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadShareImageDataUrl } from "./share-card-image";

function serve(body: Buffer, contentType: string) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array(body), { status: 200, headers: { "content-type": contentType } })));
}

const pixels = () => sharp({ create: { width: 30, height: 20, channels: 3, background: "#e8520a" } });

describe("loadShareImageDataUrl: only JPEG, PNG and WebP are decoded", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("converts a JPEG, PNG or WebP image to a JPEG data URL", async () => {
    for (const image of [await pixels().jpeg().toBuffer(), await pixels().png().toBuffer(), await pixels().webp().toBuffer()]) {
      serve(image, "application/octet-stream");
      expect(await loadShareImageDataUrl("https://cdn.example.com/image")).toMatch(/^data:image\/jpeg;base64,/);
    }
  });

  it("leaves the card without image for an SVG, a GIF or an AVIF, whatever the declared type", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
    for (const [body, type] of [
      [svg, "image/svg+xml"],
      [svg, "image/png"],
      [await pixels().gif().toBuffer(), "image/gif"],
      [await pixels().avif().toBuffer(), "image/jpeg"],
    ] as const) {
      serve(body, type);
      expect(await loadShareImageDataUrl("https://cdn.example.com/image.png")).toBeNull();
    }
  });
});
