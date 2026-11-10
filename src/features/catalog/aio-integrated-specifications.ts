import { z } from "zod";
import {
  VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE,
  videoEcosystemField,
  videoEcosystemMatchesVideoSystem,
} from "./video-ecosystem";

// Elements soldered onto a whoop AIO board (component_bundles with
// integration_mode 'aio', optional item roles 'radio-receiver' and
// 'video-transmitter'). Lighter than the standalone receiver / VTX schemas:
// an integrated receiver has no weight, input voltage or UART of its own —
// it is wired to the FC on the board.

const positiveNumber = (fieldName: string) =>
  z
    .number({ error: `${fieldName} doit être un nombre.` })
    .positive(`${fieldName} doit être strictement positif.`);

const positiveInteger = (fieldName: string) =>
  z
    .number({ error: `${fieldName} doit être un nombre entier.` })
    .int(`${fieldName} doit être un nombre entier.`)
    .positive(`${fieldName} doit être strictement positif.`);

const nonEmptyText = (fieldName: string) =>
  z
    .string({ error: `${fieldName} doit être du texte.` })
    .trim()
    .min(1, `${fieldName} ne doit pas être vide.`);

const booleanValue = (fieldName: string) =>
  z.boolean({ error: `${fieldName} doit être un booléen.` });

export const IntegratedRadioReceiverSpecificationsSchema = z
  .object({
    radio_protocol: nonEmptyText("radio_protocol"),
    frequency_band: nonEmptyText("frequency_band"),
    telemetry_supported: booleanValue("telemetry_supported").nullable(),
    antenna_count: positiveInteger("antenna_count").nullable(),
  })
  .strict();

export type IntegratedRadioReceiverSpecifications = z.infer<
  typeof IntegratedRadioReceiverSpecificationsSchema
>;

export const IntegratedVideoTransmitterSpecificationsSchema = z
  .object({
    video_system: nonEmptyText("video_system"),
    // Same field as the standalone VTX (video-ecosystem.ts): compared with
    // the camera's by checkVideoTransmitterFpvCameraCompatibility.
    video_ecosystem: videoEcosystemField,
    frequency_band: nonEmptyText("frequency_band"),
    max_output_power_mw: positiveNumber("max_output_power_mw"),
    // Connector of the board's antenna socket (U.FL…), or null when the
    // antenna is soldered on (then includes_antenna is true).
    antenna_connector: nonEmptyText("antenna_connector").nullable(),
    // True when the antenna comes soldered to the board: the Builder's
    // antenna step is then covered by the AIO.
    includes_antenna: booleanValue("includes_antenna"),
  })
  .strict()
  .refine(
    (specifications) =>
      videoEcosystemMatchesVideoSystem(specifications.video_ecosystem, specifications.video_system),
    { message: VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE, path: ["video_ecosystem"] },
  );

export type IntegratedVideoTransmitterSpecifications = z.infer<
  typeof IntegratedVideoTransmitterSpecificationsSchema
>;
