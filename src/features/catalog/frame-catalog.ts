import { ZodError } from "zod";
import {
  FrameSpecificationsSchema,
  type FrameSpecifications,
} from "./frame-specifications";

export type CatalogFrame = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: FrameSpecifications;
};

export type ComponentFrameRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class FrameSpecificationsValidationError extends Error {
  constructor(slug: string, cause: ZodError) {
    super(`Les spécifications de la frame ${slug} sont invalides.`);
    this.name = "FrameSpecificationsValidationError";
    this.cause = cause;
  }
}

export function mapFrameRow(row: ComponentFrameRow): CatalogFrame {
  const parsedSpecifications = FrameSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new FrameSpecificationsValidationError(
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

export function mapFrameRows(rows: ComponentFrameRow[]): CatalogFrame[] {
  return rows.map(mapFrameRow);
}
