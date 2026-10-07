import { ZodError } from "zod";
import { parseSpecificationProvenance, type SpecificationProvenance } from "./specification-provenance";
import {
  VideoAntennaSpecificationsSchema,
  type VideoAntennaSpecifications,
} from "./video-antenna-specifications";

export type CatalogVideoAntenna = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  specifications: VideoAntennaSpecifications;
  // Non-proved values (unsourced, documented erratum): see
  // specification-provenance.ts.
  specificationProvenance?: SpecificationProvenance;
};

export type ComponentVideoAntennaRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  price_cents: number | null;
  specifications: unknown;
  specification_provenance?: unknown;
};

export class VideoAntennaSpecificationsValidationError extends Error {
  readonly slug: string;

  constructor(slug: string, cause: ZodError) {
    super(`Les specifications de l'antenne video ${slug} sont invalides.`);
    this.name = "VideoAntennaSpecificationsValidationError";
    this.cause = cause;
    this.slug = slug;
  }
}

export function mapVideoAntennaRow(
  row: ComponentVideoAntennaRow,
): CatalogVideoAntenna {
  const parsedSpecifications = VideoAntennaSpecificationsSchema.safeParse(
    row.specifications,
  );

  if (!parsedSpecifications.success) {
    throw new VideoAntennaSpecificationsValidationError(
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
    specificationProvenance: parseSpecificationProvenance(row.specification_provenance),
  };
}

export function mapVideoAntennaRows(
  rows: ComponentVideoAntennaRow[],
): CatalogVideoAntenna[] {
  return rows.map(mapVideoAntennaRow);
}
