import { z } from "zod";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
  type BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import { ProviderProductPublicationError } from "./provider-product-publication-errors";
import {
  PROVIDER_PRODUCT_PUBLICATION_STATUSES,
  type ProviderProductPublicationStatus,
} from "./provider-product-publication-types";

export type ProviderProductPublicationUiState =
  | { kind: "none" }
  | {
      kind: "publication";
      publicationId: string;
      publicationStatus: ProviderProductPublicationStatus;
      publicComponentId: string | null;
      publicComponentSlug: string | null;
      publicComponentCategorySlug: BuilderComponentRouteSlug | null;
    };

const NonEmptyStringSchema = z.string().trim().min(1);
const PublicationUiStateRowSchema = z.object({
  publication_id: NonEmptyStringSchema,
  publication_status: z.enum(PROVIDER_PRODUCT_PUBLICATION_STATUSES),
  public_component_id: NonEmptyStringSchema.nullable(),
  public_component_slug: NonEmptyStringSchema.nullable(),
  public_component_category_slug: z.enum(BUILDER_COMPONENT_ROUTE_SLUGS).nullable(),
});

export function parseProviderProductPublicationUiStateRow(
  input: unknown,
): ProviderProductPublicationUiState {
  const parsed = PublicationUiStateRowSchema.safeParse(input);

  if (!parsed.success) {
    throw new ProviderProductPublicationError(
      "repository-error",
      "État de publication incohérent.",
    );
  }

  const row = parsed.data;
  const hasLinkedComponent = row.public_component_id !== null;
  const hasPublicComponentSlug = row.public_component_slug !== null;
  const hasPublicComponentCategory =
    row.public_component_category_slug !== null;

  if (
    !hasLinkedComponent &&
    (hasPublicComponentSlug || hasPublicComponentCategory)
  ) {
    throw new ProviderProductPublicationError(
      "repository-error",
      "État de publication incohérent.",
    );
  }

  if (
    hasLinkedComponent &&
    (!hasPublicComponentSlug || !hasPublicComponentCategory)
  ) {
    throw new ProviderProductPublicationError(
      "repository-error",
      "État de publication incohérent.",
    );
  }

  if (row.publication_status === "published" && !hasLinkedComponent) {
    throw new ProviderProductPublicationError(
      "repository-error",
      "État de publication incohérent.",
    );
  }

  return {
    kind: "publication",
    publicationId: row.publication_id,
    publicationStatus: row.publication_status,
    publicComponentId: row.public_component_id,
    publicComponentSlug: row.public_component_slug,
    publicComponentCategorySlug: row.public_component_category_slug,
  };
}
