import {
  IntegratedRadioReceiverSpecificationsSchema,
  IntegratedVideoTransmitterSpecificationsSchema,
} from "../../features/catalog/aio-integrated-specifications";
import { z } from "zod";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import { MotorSpecificationsSchema } from "../../features/catalog/motor-specifications";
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

// TODO: items.flightController/items.esc require every field even when
// AliExpress never supplies it (UART, weights, firmware, connector,
// blackbox). Relaxing this means evolving the shared catalog contract
// used by all standalone ESC/FC categories, not just this draft — see
// docs/fc-esc-stack-unconfirmed-specs.md before changing it.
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
      // Whoop AIO only (the publication refuses them on a two-board stack).
      radioReceiver: IntegratedRadioReceiverSpecificationsSchema.optional(),
      videoTransmitter: IntegratedVideoTransmitterSpecificationsSchema.optional(),
    }).strict(),
  })
  .strict();

export const MotorStructuredSpecSourceDraftSchema = z
  .object(MotorSpecificationsSchema.shape)
  .partial()
  .strict()
  .refine((specifications) => Object.keys(specifications).length > 0, {
    message: "La source structurée Motor doit contenir au moins une valeur.",
  })
  .refine(
    (specifications) =>
      specifications.min_battery_cells === undefined ||
      specifications.max_battery_cells === undefined ||
      specifications.max_battery_cells >= specifications.min_battery_cells,
    {
      message:
        "max_battery_cells doit être supérieur ou égal à min_battery_cells.",
      path: ["max_battery_cells"],
    },
  );

export type MotorStructuredSpecSourceDraft = z.infer<
  typeof MotorStructuredSpecSourceDraftSchema
>;
