import type { ProviderProductPublicationStatus } from "../provider-product-publication";
import type { PublishableFcEscStack } from "./fc-esc-stack-publication-types";

export type PublishFcEscStackInput = Readonly<{
  providerProductId: string;
  structuredSourceRevision: number;
  stack: PublishableFcEscStack;
  publishedAt: Date;
}>;

export type PublishFcEscStackResult = Readonly<{
  providerProductId: string;
  publicationId: string;
  publicBundleId: string;
  slug: string;
  publicationStatus: Extract<ProviderProductPublicationStatus, "published">;
  changed: boolean;
}>;

export type FcEscStackPublicationRepository = Readonly<{
  publish(input: PublishFcEscStackInput): Promise<PublishFcEscStackResult>;
}>;

export type FcEscStackPublicationRow = Readonly<{
  id: unknown;
  provider_product_id: unknown;
  public_component_id: unknown;
  public_bundle_id: unknown;
  publication_status: unknown;
  structured_spec_source_event_id?: unknown;
}>;

export type FcEscStackPublicationBundleRow = Readonly<{
  id: unknown;
  slug: unknown;
  catalog_status: unknown;
}>;

export type FcEscStackPublicationBundleInsertParameters = Readonly<{
  bundle_type: "fc-esc-stack";
  integration_mode: "two-board-stack" | "aio";
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  mount_pattern_mm: string;
  fc_esc_connection: string;
  stack_height_mm: number | null;
  total_weight_grams: number;
  catalog_status: "active";
  withdrawn_at: null;
  created_at: Date;
  updated_at: Date;
}>;

type BundleItemSpecificationsByRole = {
  "flight-controller": PublishableFcEscStack["items"]["flightController"]["specifications"];
  esc: PublishableFcEscStack["items"]["esc"]["specifications"];
  "radio-receiver": NonNullable<PublishableFcEscStack["items"]["radioReceiver"]>["specifications"];
  "video-transmitter": NonNullable<PublishableFcEscStack["items"]["videoTransmitter"]>["specifications"];
};

export type FcEscStackPublicationBundleItemInsertParameters<
  TRole extends keyof BundleItemSpecificationsByRole = keyof BundleItemSpecificationsByRole,
> = Readonly<{
  bundle_id: string;
  role: TRole;
  specifications: BundleItemSpecificationsByRole[TRole];
  created_at: Date;
  updated_at: Date;
}>;
