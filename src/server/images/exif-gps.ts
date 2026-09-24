// Minimal EXIF (TIFF) reader: does this EXIF block contain GPS data?
// Used by scripts/reencode-stored-photos.ts to list already stored photos
// that leak a location, before re-encoding them. Takes the `exif` buffer
// returned by sharp().metadata() (optionally prefixed with "Exif\0\0").

const GPS_IFD_POINTER_TAG = 0x8825;
const EXIF_HEADER = Buffer.from("Exif\0\0", "binary");

function readTiff(exif: Buffer) {
  const tiff = exif.subarray(0, 6).equals(EXIF_HEADER) ? exif.subarray(6) : exif;

  if (tiff.length < 8) return null;

  const byteOrder = tiff.toString("binary", 0, 2);
  const littleEndian = byteOrder === "II";

  if (!littleEndian && byteOrder !== "MM") return null;

  const u16 = (offset: number) =>
    littleEndian ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset);
  const u32 = (offset: number) =>
    littleEndian ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset);

  return { tiff, u16, u32 };
}

/** Number of tags in the GPS IFD (0 when there is no GPS data). */
export function countExifGpsTags(exif: Buffer | undefined | null): number {
  if (!exif) return 0;

  try {
    const reader = readTiff(exif);
    if (!reader) return 0;
    const { tiff, u16, u32 } = reader;

    const ifd0Offset = u32(4);
    if (ifd0Offset + 2 > tiff.length) return 0;
    const entryCount = u16(ifd0Offset);

    for (let index = 0; index < entryCount; index += 1) {
      const entryOffset = ifd0Offset + 2 + index * 12;
      if (entryOffset + 12 > tiff.length) return 0;

      if (u16(entryOffset) === GPS_IFD_POINTER_TAG) {
        const gpsIfdOffset = u32(entryOffset + 8);
        if (gpsIfdOffset + 2 > tiff.length) return 0;
        return u16(gpsIfdOffset);
      }
    }

    return 0;
  } catch {
    // Malformed EXIF: treated as "no readable GPS data".
    return 0;
  }
}

export function hasExifGps(exif: Buffer | undefined | null): boolean {
  return countExifGpsTags(exif) > 0;
}
