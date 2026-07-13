import { ZodError } from "zod";
import {
  VideoTransmitterSpecificationsSchema,
  type VideoTransmitterSpecifications,
} from "./video-transmitter-specifications";

export type CatalogVideoTransmitter = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: VideoTransmitterSpecifications;
};

export type ComponentVideoTransmitterRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class VideoTransmitterSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications de l'emetteur video ${slug} sont invalides.`);
    this.name = "VideoTransmitterSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapVideoTransmitterRow(
  row: ComponentVideoTransmitterRow,
): CatalogVideoTransmitter {
  const parsedSpecifications = VideoTransmitterSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new VideoTransmitterSpecificationsValidationError(
      row.slug,
      parsedSpecifications.error,
    );
  }

  return {
    id: row.id,
    brand: row.brand,
    model: row.model,
    slug: row.slug,
    description: row.description,
    imageUrl: row.image_url,
    priceCents: row.price_cents,
    specifications: parsedSpecifications.data,
  };
}

export function mapVideoTransmitterRows(
  rows: ComponentVideoTransmitterRow[],
): CatalogVideoTransmitter[] {
  return rows.map(mapVideoTransmitterRow);
}
