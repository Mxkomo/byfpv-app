import { ZodError } from "zod";
import {
  FlightControllerSpecificationsSchema,
  type FlightControllerSpecifications,
} from "./flight-controller-specifications";
import type { ComponentBundleMembership } from "./component-bundle";

export type CatalogFlightController = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: FlightControllerSpecifications;
  bundleMembership?: ComponentBundleMembership;
};

export type ComponentFlightControllerRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class FlightControllerSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications du controleur de vol ${slug} sont invalides.`);
    this.name = "FlightControllerSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapFlightControllerRow(
  row: ComponentFlightControllerRow,
): CatalogFlightController {
  const parsedSpecifications = FlightControllerSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new FlightControllerSpecificationsValidationError(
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

export function mapFlightControllerRows(
  rows: ComponentFlightControllerRow[],
): CatalogFlightController[] {
  return rows.map(mapFlightControllerRow);
}
