import { z } from "zod";

const positiveNumber = (fieldName: string) =>
  z
    .number({
      error: `${fieldName} doit être un nombre.`,
    })
    .positive(`${fieldName} doit être strictement positif.`);

const positiveInteger = (fieldName: string) =>
  z
    .number({
      error: `${fieldName} doit être un nombre entier.`,
    })
    .int(`${fieldName} doit être un nombre entier.`)
    .positive(`${fieldName} doit être strictement positif.`);

const nonEmptyText = (fieldName: string) =>
  z
    .string({
      error: `${fieldName} doit être du texte.`,
    })
    .trim()
    .min(1, `${fieldName} ne doit pas être vide.`);

const booleanValue = (fieldName: string) =>
  z.boolean({
    error: `${fieldName} doit être un booléen.`,
  });

export const RadioReceiverSpecificationsSchema = z
  .object({
    receiver_type: nonEmptyText("receiver_type"),
    radio_protocol: nonEmptyText("radio_protocol"),
    frequency_band: nonEmptyText("frequency_band"),
    fc_connection: nonEmptyText("fc_connection"),
    // Nullable : les récepteurs CRSF/ELRS grand public (ex. iFlight ELRS
    // 2.4GHz) documentent le connecteur SH1.0 mais jamais explicitement le
    // nombre d'UART requis, sur aucune des pages vendeur consultées —
    // aucune valeur inventée plutôt que de bloquer l'import. Consommé par
    // une vérification de compatibilité réelle (voir
    // src/features/compatibility/flight-controller-radio-receiver-compatibility.ts
    // et les 2 fonctions FC/RX/VTX[/GPS] associées) : ces fonctions ont été
    // étendues pour traiter null comme un état "missing-data" explicite
    // plutôt que de planter ou de deviner.
    uart_count_required: positiveInteger("uart_count_required").nullable(),
    telemetry_supported: booleanValue("telemetry_supported"),
    // Nullable : les récepteurs simples n'emploient pas toujours ce terme,
    // et le failsafe est souvent traité comme une fonctionnalité de base
    // non explicitement documentée — aucune valeur inventée plutôt que de
    // bloquer l'import. Non consommés par une vérification de
    // compatibilité (voir src/features/compatibility/).
    diversity_type: nonEmptyText("diversity_type").nullable(),
    antenna_count: positiveInteger("antenna_count"),
    min_input_voltage_volts: positiveNumber("min_input_voltage_volts"),
    max_input_voltage_volts: positiveNumber("max_input_voltage_volts"),
    failsafe_supported: booleanValue("failsafe_supported").nullable(),
    receiver_weight_grams: positiveNumber("receiver_weight_grams"),
  })
  .strict()
  .refine(
    (specifications) =>
      specifications.max_input_voltage_volts >=
      specifications.min_input_voltage_volts,
    {
      message:
        "max_input_voltage_volts doit être supérieur ou égal à min_input_voltage_volts.",
      path: ["max_input_voltage_volts"],
    },
  );

export type RadioReceiverSpecifications = z.infer<
  typeof RadioReceiverSpecificationsSchema
>;

export function parseRadioReceiverSpecifications(
  input: unknown,
): RadioReceiverSpecifications {
  return RadioReceiverSpecificationsSchema.parse(input);
}

export function safeParseRadioReceiverSpecifications(input: unknown) {
  return RadioReceiverSpecificationsSchema.safeParse(input);
}
