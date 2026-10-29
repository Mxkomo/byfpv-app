import {
  IntegratedRadioReceiverSpecificationsSchema,
  IntegratedVideoTransmitterSpecificationsSchema,
} from "../../features/catalog/aio-integrated-specifications";
import { z } from "zod";
import {
  EscSpecificationsSchema,
} from "../../features/catalog/esc-specifications";
import {
  FlightControllerSpecificationsSchema,
} from "../../features/catalog/flight-controller-specifications";
import type { FcEscStackPublicationDraft } from "../fc-esc-stack-publication/fc-esc-stack-publication-types";
import type {
  ProviderProductReviewProduct,
} from "./provider-product-review-types";

export const PROVIDER_PRODUCT_FC_ESC_STACK_DRAFT_SOURCE_VERSION =
  "fc-esc-stack-draft-v1" as const;

export const PROVIDER_PRODUCT_FC_ESC_STACK_SPEC_EXTRACTION_CATEGORY =
  "fc-esc-stack" as const;

export const PROVIDER_PRODUCT_FC_ESC_STACK_DRAFT_UNAVAILABLE_REASONS = [
  "missing-spec-extraction",
  "non-stack-spec-extraction",
  "invalid-stack-spec-extraction",
] as const;

export type ProviderProductFcEscStackDraftUnavailableReason =
  (typeof PROVIDER_PRODUCT_FC_ESC_STACK_DRAFT_UNAVAILABLE_REASONS)[number];

export type ProviderProductFcEscStackDraftSourceIssue = Readonly<{
  field: string;
  code: string;
}>;

export type ProviderProductFcEscStackPublicationDraftSource =
  | Readonly<{
      kind: "unavailable";
      reason: ProviderProductFcEscStackDraftUnavailableReason;
      issues: readonly ProviderProductFcEscStackDraftSourceIssue[];
    }>
  | Readonly<{
      kind: "available";
      extractionId: string;
      extractorVersion: string;
      extractedAt: Date;
      draftSourceVersion: typeof PROVIDER_PRODUCT_FC_ESC_STACK_DRAFT_SOURCE_VERSION;
      draft: FcEscStackPublicationDraft;
    }>;

const RequiredTextSchema = z.string().trim().min(1);
const OptionalTextSchema = z
  .string()
  .trim()
  .transform((value) => value || null)
  .nullable();
const OptionalHttpUrlSchema = z
  .string()
  .trim()
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  })
  .nullable();

const FcEscStackSpecExtractionSchema = z
  .object({
    draftSourceVersion: z.literal(
      PROVIDER_PRODUCT_FC_ESC_STACK_DRAFT_SOURCE_VERSION,
    ),
    bundleType: z.literal("fc-esc-stack"),
    integrationMode: z.enum(["two-board-stack", "aio"]),
    brand: RequiredTextSchema,
    model: RequiredTextSchema,
    slug: RequiredTextSchema,
    description: OptionalTextSchema,
    imageUrl: OptionalHttpUrlSchema,
    mountPatternMm: RequiredTextSchema,
    fcEscConnection: RequiredTextSchema,
    stackHeightMm: z.number().finite().positive().nullable(),
    totalWeightGrams: z.number().finite().positive(),
    items: z
      .object({
        flightController: FlightControllerSpecificationsSchema,
        esc: EscSpecificationsSchema,
        // Whoop AIO only (the publication refuses them on a two-board stack).
        radioReceiver: IntegratedRadioReceiverSpecificationsSchema.optional(),
        videoTransmitter: IntegratedVideoTransmitterSpecificationsSchema.optional(),
      })
      .strict(),
  })
  .strict();

function freezeIssues(
  issues: readonly z.core.$ZodIssue[],
): readonly ProviderProductFcEscStackDraftSourceIssue[] {
  return Object.freeze(
    issues.map((issue) =>
      Object.freeze({
        field: issue.path.length > 0 ? issue.path.join(".") : "specs",
        code: issue.code,
      }),
    ),
  );
}

function unavailable(
  reason: ProviderProductFcEscStackDraftUnavailableReason,
  issues: readonly ProviderProductFcEscStackDraftSourceIssue[] = [],
): ProviderProductFcEscStackPublicationDraftSource {
  return Object.freeze({
    kind: "unavailable",
    reason,
    issues: Object.freeze([...issues]),
  });
}

function freezeDraft(
  providerProductId: string,
  parsed: z.infer<typeof FcEscStackSpecExtractionSchema>,
): FcEscStackPublicationDraft {
  return Object.freeze({
    providerProductId,
    bundleType: parsed.bundleType,
    integrationMode: parsed.integrationMode,
    brand: parsed.brand,
    model: parsed.model,
    slug: parsed.slug,
    description: parsed.description,
    imageUrl: parsed.imageUrl,
    mountPatternMm: parsed.mountPatternMm,
    fcEscConnection: parsed.fcEscConnection,
    stackHeightMm: parsed.stackHeightMm,
    totalWeightGrams: parsed.totalWeightGrams,
    items: Object.freeze([
      Object.freeze({
        role: "flight-controller" as const,
        specifications: Object.freeze({ ...parsed.items.flightController }),
      }),
      Object.freeze({
        role: "esc" as const,
        specifications: Object.freeze({ ...parsed.items.esc }),
      }),
      ...(parsed.items.radioReceiver
        ? [
            Object.freeze({
              role: "radio-receiver" as const,
              specifications: Object.freeze({ ...parsed.items.radioReceiver }),
            }),
          ]
        : []),
      ...(parsed.items.videoTransmitter
        ? [
            Object.freeze({
              role: "video-transmitter" as const,
              specifications: Object.freeze({ ...parsed.items.videoTransmitter }),
            }),
          ]
        : []),
    ]),
  });
}

export function resolveProviderProductFcEscStackPublicationDraft(
  product: Pick<ProviderProductReviewProduct, "id" | "specExtraction">,
): ProviderProductFcEscStackPublicationDraftSource {
  const extraction = product.specExtraction;

  if (!extraction) {
    return unavailable("missing-spec-extraction");
  }

  if (
    extraction.category !==
    PROVIDER_PRODUCT_FC_ESC_STACK_SPEC_EXTRACTION_CATEGORY
  ) {
    return unavailable("non-stack-spec-extraction");
  }

  const parsed = FcEscStackSpecExtractionSchema.safeParse(extraction.specs);

  if (!parsed.success) {
    return unavailable(
      "invalid-stack-spec-extraction",
      freezeIssues(parsed.error.issues),
    );
  }

  return Object.freeze({
    kind: "available",
    extractionId: extraction.id,
    extractorVersion: extraction.extractorVersion,
    extractedAt: new Date(extraction.extractedAt),
    draftSourceVersion: parsed.data.draftSourceVersion,
    draft: freezeDraft(product.id, parsed.data),
  });
}
