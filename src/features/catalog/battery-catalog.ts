import { ZodError } from "zod";
import {
  BatterySpecificationsSchema,
  type BatterySpecifications,
} from "./battery-specifications";

export type CatalogBattery = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: BatterySpecifications;
};

export type ComponentBatteryRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class BatterySpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications de la batterie ${slug} sont invalides.`);
    this.name = "BatterySpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapBatteryRow(row: ComponentBatteryRow): CatalogBattery {
  const parsedSpecifications = BatterySpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new BatterySpecificationsValidationError(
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

export function mapBatteryRows(
  rows: ComponentBatteryRow[],
): CatalogBattery[] {
  return rows.map(mapBatteryRow);
}
