import { ZodError } from "zod";
import {
  RadioReceiverSpecificationsSchema,
  type RadioReceiverSpecifications,
} from "./radio-receiver-specifications";

export type CatalogRadioReceiver = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: RadioReceiverSpecifications;
};

export type ComponentRadioReceiverRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
};

export class RadioReceiverSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications du recepteur radio ${slug} sont invalides.`);
    this.name = "RadioReceiverSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapRadioReceiverRow(
  row: ComponentRadioReceiverRow,
): CatalogRadioReceiver {
  const parsedSpecifications = RadioReceiverSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new RadioReceiverSpecificationsValidationError(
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

export function mapRadioReceiverRows(
  rows: ComponentRadioReceiverRow[],
): CatalogRadioReceiver[] {
  return rows.map(mapRadioReceiverRow);
}
