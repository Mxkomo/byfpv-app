import { ZodError } from "zod";
import {
  FpvCameraSpecificationsSchema,
  type FpvCameraSpecifications,
} from "./fpv-camera-specifications";

export type CatalogFpvCamera = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: FpvCameraSpecifications;
};

export type ComponentFpvCameraRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class FpvCameraSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications de la camera FPV ${slug} sont invalides.`);
    this.name = "FpvCameraSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapFpvCameraRow(
  row: ComponentFpvCameraRow,
): CatalogFpvCamera {
  const parsedSpecifications = FpvCameraSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new FpvCameraSpecificationsValidationError(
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

export function mapFpvCameraRows(
  rows: ComponentFpvCameraRow[],
): CatalogFpvCamera[] {
  return rows.map(mapFpvCameraRow);
}
