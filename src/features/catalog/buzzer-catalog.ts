import { ZodError } from "zod";
import {
  BuzzerSpecificationsSchema,
  type BuzzerSpecifications,
} from "./buzzer-specifications";

export type CatalogBuzzer = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: BuzzerSpecifications;
};

export type ComponentBuzzerRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class BuzzerSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications du buzzer ${slug} sont invalides.`);
    this.name = "BuzzerSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapBuzzerRow(row: ComponentBuzzerRow): CatalogBuzzer {
  const parsedSpecifications = BuzzerSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new BuzzerSpecificationsValidationError(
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

export function mapBuzzerRows(rows: ComponentBuzzerRow[]): CatalogBuzzer[] {
  return rows.map(mapBuzzerRow);
}
