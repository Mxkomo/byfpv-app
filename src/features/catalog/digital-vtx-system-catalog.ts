import { ZodError } from "zod";
import {
  DigitalVtxSystemSpecificationsSchema,
  type DigitalVtxSystemSpecifications,
} from "./digital-vtx-system-specifications";

export type CatalogDigitalVtxSystem = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: DigitalVtxSystemSpecifications;
};

export type ComponentDigitalVtxSystemRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class DigitalVtxSystemSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications du systeme video numerique ${slug} sont invalides.`);
    this.name = "DigitalVtxSystemSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapDigitalVtxSystemRow(
  row: ComponentDigitalVtxSystemRow,
): CatalogDigitalVtxSystem {
  const parsedSpecifications = DigitalVtxSystemSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new DigitalVtxSystemSpecificationsValidationError(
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

export function mapDigitalVtxSystemRows(
  rows: ComponentDigitalVtxSystemRow[],
): CatalogDigitalVtxSystem[] {
  return rows.map(mapDigitalVtxSystemRow);
}
