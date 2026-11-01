import { z } from "zod";
import { powerConnectorMounting } from "./power-connector-mounting";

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

export const FlightControllerSpecificationsSchema = z
  .object({
    controller_type: nonEmptyText("controller_type"),
    mcu: nonEmptyText("mcu"),
    gyro: nonEmptyText("gyro"),
    // Nullable : aucune source AliExpress fiable trouvée pour ce champ (le
    // 6 publié sur le SoloGood F405 55A était une estimation, voir
    // docs/fc-esc-stack-unconfirmed-specs.md). Consommé par 5 vérifications
    // de compatibilité : la donnée manquante produit un verdict
    // "missing-data" explicite plutôt qu'un faux compatible/incompatible
    // (voir Priorité 5, src/features/compatibility/compatibility-verdict.ts).
    uart_count: positiveInteger("uart_count").nullable(),
    motor_output_count: positiveInteger("motor_output_count"),
    min_battery_cells: positiveInteger("min_battery_cells"),
    max_battery_cells: positiveInteger("max_battery_cells"),
    mount_pattern_mm: nonEmptyText("mount_pattern_mm"),
    firmware: nonEmptyText("firmware"),
    has_osd: booleanValue("has_osd"),
    // Nullable : certains FC utilisent un slot microSD amovible plutôt
    // qu'une puce flash embarquée de taille fixe (ex. SpeedyBee F405 V4,
    // "supporte SDSC/SDHC jusqu'à 32GB") — la capacité dépend de la carte
    // insérée par l'utilisateur, pas du produit. Champ purement informatif,
    // non consommé par une vérification de compatibilité (voir
    // docs/fc-esc-stack-unconfirmed-specs.md).
    blackbox_storage_mb: positiveInteger("blackbox_storage_mb").nullable(),
    has_barometer: booleanValue("has_barometer"),
    fc_weight_grams: positiveNumber("fc_weight_grams"),
    // Optionnel et nullable : connecteur de batterie soudé sur la carte,
    // seulement quand la batterie s'y branche directement (AIO 1S : BT2.0,
    // A30, PH2.0…). Null pour un FC alimenté par l'ESC (5"). Consommé par
    // checkBatteryConnectorCompatibility, qui ne se prononce que si les
    // deux valeurs sont connues.
    battery_connector: nonEmptyText("battery_connector").nullable().optional(),
    // Optionnel et nullable : même sens que esc.power_connector_mounting
    // (« pigtail » remplaçable / « board » intégrée ; absent = inconnu).
    battery_connector_mounting: powerConnectorMounting("battery_connector_mounting")
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (specifications) =>
      specifications.max_battery_cells >= specifications.min_battery_cells,
    {
      message:
        "max_battery_cells doit être supérieur ou égal à min_battery_cells.",
      path: ["max_battery_cells"],
    },
  );

export type FlightControllerSpecifications = z.infer<
  typeof FlightControllerSpecificationsSchema
>;

export function parseFlightControllerSpecifications(
  input: unknown,
): FlightControllerSpecifications {
  return FlightControllerSpecificationsSchema.parse(input);
}

export function safeParseFlightControllerSpecifications(input: unknown) {
  return FlightControllerSpecificationsSchema.safeParse(input);
}
