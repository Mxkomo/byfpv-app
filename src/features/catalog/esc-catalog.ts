import { ZodError } from "zod";
import {
  EscSpecificationsSchema,
  type EscSpecifications,
} from "./esc-specifications";
import type { ComponentBundleMembership } from "./component-bundle";

export type CatalogEsc = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: EscSpecifications;
  bundleMembership?: ComponentBundleMembership;
};

export type ComponentEscRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class EscSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications de l'ESC ${slug} sont invalides.`);
    this.name = "EscSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapEscRow(row: ComponentEscRow): CatalogEsc {
  const parsedSpecifications = EscSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new EscSpecificationsValidationError(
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

export function mapEscRows(rows: ComponentEscRow[]): CatalogEsc[] {
  return rows.map(mapEscRow);
}
