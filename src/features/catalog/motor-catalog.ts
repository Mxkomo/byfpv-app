import { ZodError } from "zod";
import {
  MotorSpecificationsSchema,
  type MotorSpecifications,
} from "./motor-specifications";

export type CatalogMotor = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: MotorSpecifications;
};

export type ComponentMotorRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class MotorSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications du moteur ${slug} sont invalides.`);
    this.name = "MotorSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapMotorRow(row: ComponentMotorRow): CatalogMotor {
  const parsedSpecifications = MotorSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new MotorSpecificationsValidationError(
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

export function mapMotorRows(rows: ComponentMotorRow[]): CatalogMotor[] {
  return rows.map(mapMotorRow);
}
