import { z } from "zod";
import { PROVIDER_PRODUCT_PUBLICATION_STATUSES } from "../provider-product-publication/provider-product-publication-types";
import {
  FcEscStackPublicationRepositoryError,
} from "./fc-esc-stack-publication-repository-errors";
import type {
  FcEscStackPublicationBundleInsertParameters,
  FcEscStackPublicationBundleItemInsertParameters,
  FcEscStackPublicationBundleRow,
  FcEscStackPublicationRow,
  PublishFcEscStackResult,
} from "./fc-esc-stack-publication-repository-types";
import type { PublishableFcEscStack } from "./fc-esc-stack-publication-types";

const IdSchema = z.string().trim().min(1);
const PublicationRowSchema = z
  .object({
    id: IdSchema,
    provider_product_id: IdSchema,
    public_component_id: IdSchema.nullable(),
    public_bundle_id: IdSchema.nullable(),
    publication_status: z.enum(PROVIDER_PRODUCT_PUBLICATION_STATUSES),
  })
  .strict();
const BundleRowSchema = z
  .object({
    id: IdSchema,
    slug: IdSchema,
    catalog_status: z.literal("active"),
  })
  .strict();

export function toFcEscStackBundleInsertParameters({
  stack,
  createdAt,
}: Readonly<{
  stack: PublishableFcEscStack;
  createdAt: Date;
}>): FcEscStackPublicationBundleInsertParameters {
  return {
    bundle_type: stack.bundleType,
    integration_mode: stack.integrationMode,
    brand: stack.brand,
    model: stack.model,
    slug: stack.slug,
    description: stack.description,
    image_url: stack.imageUrl,
    mount_pattern_mm: stack.mountPatternMm,
    fc_esc_connection: stack.fcEscConnection,
    stack_height_mm: stack.stackHeightMm,
    total_weight_grams: stack.totalWeightGrams,
    catalog_status: "active",
    withdrawn_at: null,
    created_at: createdAt,
    updated_at: createdAt,
  };
}

export function toFcEscStackBundleItemInsertParameters({
  stack,
  publicBundleId,
  createdAt,
}: Readonly<{
  stack: PublishableFcEscStack;
  publicBundleId: string;
  createdAt: Date;
}>): readonly [
  FcEscStackPublicationBundleItemInsertParameters<"flight-controller">,
  FcEscStackPublicationBundleItemInsertParameters<"esc">,
  ...FcEscStackPublicationBundleItemInsertParameters<"radio-receiver" | "video-transmitter">[],
] {
  const { radioReceiver, videoTransmitter } = stack.items;
  return [
    {
      bundle_id: publicBundleId,
      role: "flight-controller",
      specifications: stack.items.flightController.specifications,
      created_at: createdAt,
      updated_at: createdAt,
    },
    {
      bundle_id: publicBundleId,
      role: "esc",
      specifications: stack.items.esc.specifications,
      created_at: createdAt,
      updated_at: createdAt,
    },
    // A whoop AIO's integrated receiver and VTX, when it has them.
    ...(radioReceiver
      ? [
          {
            bundle_id: publicBundleId,
            role: "radio-receiver" as const,
            specifications: radioReceiver.specifications,
            created_at: createdAt,
            updated_at: createdAt,
          },
        ]
      : []),
    ...(videoTransmitter
      ? [
          {
            bundle_id: publicBundleId,
            role: "video-transmitter" as const,
            specifications: videoTransmitter.specifications,
            created_at: createdAt,
            updated_at: createdAt,
          },
        ]
      : []),
  ];
}

export function toFcEscStackPublicationFromPostgresRow({
  row,
  expectedProviderProductId,
}: Readonly<{
  row: FcEscStackPublicationRow;
  expectedProviderProductId: string;
}>) {
  const parsed = PublicationRowSchema.safeParse(row);

  if (
    !parsed.success ||
    parsed.data.provider_product_id !== expectedProviderProductId
  ) {
    throw new FcEscStackPublicationRepositoryError(
      "invalid-publication-state",
      "État PostgreSQL de publication fournisseur incohérent.",
    );
  }

  return parsed.data;
}

export function toFcEscStackBundleFromPostgresRow(
  row: FcEscStackPublicationBundleRow,
) {
  const parsed = BundleRowSchema.safeParse(row);

  if (!parsed.success) {
    throw new FcEscStackPublicationRepositoryError(
      "invalid-bundle-persistence",
      "Stack publique PostgreSQL incohérente.",
    );
  }

  return parsed.data;
}

export function toPublishFcEscStackResult({
  providerProductId,
  publication,
  bundle,
  changed,
}: Readonly<{
  providerProductId: string;
  publication: ReturnType<typeof toFcEscStackPublicationFromPostgresRow>;
  bundle: ReturnType<typeof toFcEscStackBundleFromPostgresRow>;
  changed: boolean;
}>): PublishFcEscStackResult {
  if (
    publication.publication_status !== "published" ||
    publication.public_component_id !== null ||
    publication.public_bundle_id !== bundle.id
  ) {
    throw new FcEscStackPublicationRepositoryError(
      "publication-persistence-failed",
      "La cible bundle de la publication fournisseur est incohérente.",
    );
  }

  return {
    providerProductId,
    publicationId: publication.id,
    publicBundleId: bundle.id,
    slug: bundle.slug,
    publicationStatus: "published",
    changed,
  };
}
