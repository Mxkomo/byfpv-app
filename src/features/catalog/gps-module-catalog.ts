import { ZodError } from "zod";
import {
  GpsModuleSpecificationsSchema,
  type GpsModuleSpecifications,
} from "./gps-module-specifications";

export type CatalogGpsModule = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: GpsModuleSpecifications;
};

export type ComponentGpsModuleRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class GpsModuleSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications du module GPS ${slug} sont invalides.`);
    this.name = "GpsModuleSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapGpsModuleRow(
  row: ComponentGpsModuleRow,
): CatalogGpsModule {
  const parsedSpecifications = GpsModuleSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new GpsModuleSpecificationsValidationError(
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

export function mapGpsModuleRows(
  rows: ComponentGpsModuleRow[],
): CatalogGpsModule[] {
  return rows.map(mapGpsModuleRow);
}
