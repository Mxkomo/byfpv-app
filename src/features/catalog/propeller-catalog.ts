import { ZodError } from "zod";
import {
  PropellerSpecificationsSchema,
  type PropellerSpecifications,
} from "./propeller-specifications";

export type CatalogPropeller = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: PropellerSpecifications;
};

export type ComponentPropellerRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class PropellerSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications de l'helice ${slug} sont invalides.`);
    this.name = "PropellerSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapPropellerRow(row: ComponentPropellerRow): CatalogPropeller {
  const parsedSpecifications = PropellerSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new PropellerSpecificationsValidationError(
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

export function mapPropellerRows(
  rows: ComponentPropellerRow[],
): CatalogPropeller[] {
  return rows.map(mapPropellerRow);
}
