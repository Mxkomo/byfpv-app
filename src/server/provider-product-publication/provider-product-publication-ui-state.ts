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
  | {
      kind: "none";
      fcEscStackPublication: ProviderProductFcEscStackPublicationUiState;
    }
  | {
      kind: "publication";
      publicationId: string;
      publicationStatus: ProviderProductPublicationStatus;
      publicComponentId: string | null;
      publicComponentSlug: string | null;
      publicComponentCategorySlug: BuilderComponentRouteSlug | null;
      fcEscStackPublication: ProviderProductFcEscStackPublicationUiState;
    };

export type ProviderProductFcEscStackPublicationUiState =
  | Readonly<{ state: "not-published" }>
  | Readonly<{
      state: "published";
      publicationId: string;
      publicBundleId: string;
      bundleType: "fc-esc-stack";
      slug: string;
      publicationStatus: "published";
      bundleCatalogStatus: "active";
    }>
  | Readonly<{
      state: "withdrawn";
      publicationId: string;
      publicBundleId: string;
      bundleType: "fc-esc-stack";
      slug: string;
      publicationStatus: "withdrawn";
      bundleCatalogStatus: "withdrawn";
      withdrawnAt: string;
    }>
  | Readonly<{
      state: "conflict";
      reason:
        | "component-target"
        | "targetless-publication"
        | "multiple-targets"
        | "missing-bundle"
        | "unsupported-bundle-type"
        | "inconsistent-status";
    }>;

const NonEmptyStringSchema = z.string().trim().min(1);
const PublicationUiStateRowSchema = z.object({
  publication_id: NonEmptyStringSchema,
  publication_status: z.enum(PROVIDER_PRODUCT_PUBLICATION_STATUSES),
  public_component_id: NonEmptyStringSchema.nullable(),
  public_component_slug: NonEmptyStringSchema.nullable(),
  public_component_category_slug: z.enum(BUILDER_COMPONENT_ROUTE_SLUGS).nullable(),
  public_bundle_id: NonEmptyStringSchema.nullable().optional().default(null),
  public_bundle_type: z.string().trim().min(1).nullable().optional().default(null),
  public_bundle_slug: NonEmptyStringSchema.nullable().optional().default(null),
  public_bundle_catalog_status: z
    .string()
    .trim()
    .min(1)
    .nullable()
    .optional()
    .default(null),
  public_bundle_withdrawn_at: z.date().nullable().optional().default(null),
  publication_withdrawn_at: z.date().nullable().optional().default(null),
});

function invalidPublicationState(): never {
  throw new ProviderProductPublicationError(
    "repository-error",
    "État de publication incohérent.",
  );
}

function parseFcEscStackPublicationUiState(
  row: z.infer<typeof PublicationUiStateRowSchema>,
): ProviderProductFcEscStackPublicationUiState {
  const hasComponent = row.public_component_id !== null;
  const hasBundle = row.public_bundle_id !== null;
  const hasBundleDetails =
    row.public_bundle_type !== null ||
    row.public_bundle_slug !== null ||
    row.public_bundle_catalog_status !== null ||
    row.public_bundle_withdrawn_at !== null;

  if (hasComponent && hasBundle) {
    return { state: "conflict", reason: "multiple-targets" };
  }

  if (hasComponent) {
    return { state: "conflict", reason: "component-target" };
  }

  if (!hasBundle) {
    if (hasBundleDetails) {
      invalidPublicationState();
    }

    return { state: "conflict", reason: "targetless-publication" };
  }

  const publicBundleId = row.public_bundle_id;
  const publicBundleSlug = row.public_bundle_slug;

  if (publicBundleId === null) {
    return { state: "conflict", reason: "missing-bundle" };
  }

  if (
    row.public_bundle_type === null ||
    publicBundleSlug === null ||
    row.public_bundle_catalog_status === null
  ) {
    return { state: "conflict", reason: "missing-bundle" };
  }

  if (row.public_bundle_type !== "fc-esc-stack") {
    return { state: "conflict", reason: "unsupported-bundle-type" };
  }

  if (
    row.publication_status === "published" &&
    row.public_bundle_catalog_status === "active" &&
    row.public_bundle_withdrawn_at === null &&
    row.publication_withdrawn_at === null
  ) {
    return {
      state: "published",
      publicationId: row.publication_id,
      publicBundleId,
      bundleType: "fc-esc-stack",
      slug: publicBundleSlug,
      publicationStatus: "published",
      bundleCatalogStatus: "active",
    };
  }

  if (
    row.publication_status === "withdrawn" &&
    row.public_bundle_catalog_status === "withdrawn" &&
    row.public_bundle_withdrawn_at !== null &&
    row.publication_withdrawn_at !== null
  ) {
    if (
      row.public_bundle_withdrawn_at.getTime() !==
      row.publication_withdrawn_at.getTime()
    ) {
      return { state: "conflict", reason: "inconsistent-status" };
    }

    return {
      state: "withdrawn",
      publicationId: row.publication_id,
      publicBundleId,
      bundleType: "fc-esc-stack",
      slug: publicBundleSlug,
      publicationStatus: "withdrawn",
      bundleCatalogStatus: "withdrawn",
      withdrawnAt: row.publication_withdrawn_at.toISOString(),
    };
  }

  if (
    row.publication_status === "published" ||
    row.publication_status === "withdrawn"
  ) {
    return { state: "conflict", reason: "inconsistent-status" };
  }

  return { state: "conflict", reason: "inconsistent-status" };
}

export function parseProviderProductPublicationUiStateRow(
  input: unknown,
): ProviderProductPublicationUiState {
  const parsed = PublicationUiStateRowSchema.safeParse(input);

  if (!parsed.success) {
    return invalidPublicationState();
  }

  const row = parsed.data;
  const hasLinkedComponent = row.public_component_id !== null;
  const hasLinkedBundle = row.public_bundle_id !== null;
  const hasPublicComponentSlug = row.public_component_slug !== null;
  const hasPublicComponentCategory =
    row.public_component_category_slug !== null;

  if (
    !hasLinkedComponent &&
    (hasPublicComponentSlug || hasPublicComponentCategory)
  ) {
    invalidPublicationState();
  }

  if (
    hasLinkedComponent &&
    (!hasPublicComponentSlug || !hasPublicComponentCategory)
  ) {
    invalidPublicationState();
  }

  if (
    row.publication_status === "published" &&
    !hasLinkedComponent &&
    !hasLinkedBundle
  ) {
    invalidPublicationState();
  }

  return {
    kind: "publication",
    publicationId: row.publication_id,
    publicationStatus: row.publication_status,
    publicComponentId: row.public_component_id,
    publicComponentSlug: row.public_component_slug,
    publicComponentCategorySlug: row.public_component_category_slug,
    fcEscStackPublication: parseFcEscStackPublicationUiState(row),
  };
}
