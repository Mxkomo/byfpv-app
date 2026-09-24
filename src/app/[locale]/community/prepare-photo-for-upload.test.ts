import { describe, expect, it } from "vitest";
import {
  computeUploadDimensions,
  preparePhotoForUpload,
  UPLOAD_TARGET_MAX_BYTES,
} from "./prepare-photo-for-upload";

describe("computeUploadDimensions", () => {
  it("scales the longest side down to 2048 px, keeping the aspect ratio", () => {
    expect(computeUploadDimensions(4000, 3000)).toEqual({ width: 2048, height: 1536 });
    expect(computeUploadDimensions(3000, 4000)).toEqual({ width: 1536, height: 2048 });
  });

  it("never upscales a small image", () => {
    expect(computeUploadDimensions(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("preparePhotoForUpload", () => {
  it("returns a file already under the target size untouched", async () => {
    const file = new File([new Uint8Array(1024)], "photo.jpg", { type: "image/jpeg" });

    await expect(preparePhotoForUpload(file)).resolves.toBe(file);
  });

  it("falls back to the original file when the browser cannot decode it", async () => {
    // Pas de createImageBitmap dans l'environnement de test : même chemin
    // qu'un format que le navigateur ne sait pas décoder.
    const file = new File(
      [new Uint8Array(UPLOAD_TARGET_MAX_BYTES + 1)],
      "photo.heic",
      { type: "image/heic" },
    );

    await expect(preparePhotoForUpload(file)).resolves.toBe(file);
  });
});
