import { z } from "zod";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import {
  FC_ESC_STACK_STRUCTURED_SPEC_CATEGORY,
  FC_ESC_STACK_STRUCTURED_SPEC_SOURCE_VERSION,
} from "./provider-product-structured-spec-source-types";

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

export const FcEscStackStructuredSpecSourceDraftSchema = z
  .object({
    draftSourceVersion: z.literal(FC_ESC_STACK_STRUCTURED_SPEC_SOURCE_VERSION),
    bundleType: z.literal(FC_ESC_STACK_STRUCTURED_SPEC_CATEGORY),
    integrationMode: z.enum(["two-board-stack", "aio"]),
    brand: z.string().trim().min(1),
    model: z.string().trim().min(1),
    slug: z.string().trim().min(1),
    description: z.string().trim().transform((value) => value || null).nullable(),
    imageUrl: OptionalHttpUrlSchema,
    mountPatternMm: z.string().trim().min(1),
    fcEscConnection: z.string().trim().min(1),
    stackHeightMm: z.number().finite().positive().nullable(),
    totalWeightGrams: z.number().finite().positive(),
    items: z.object({
      flightController: FlightControllerSpecificationsSchema,
      esc: EscSpecificationsSchema,
    }).strict(),
  })
  .strict();
