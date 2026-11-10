import { z } from "zod";
import {
  VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE,
  videoEcosystemField,
  videoEcosystemMatchesVideoSystem,
} from "./video-ecosystem";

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

export const VideoTransmitterSpecificationsSchema = z
  .object({
    // Optionnel et nullable, comme sur digital-vtx-system : un combo
    // caméra + VTX analogique (BetaFPV C02/C03 + M03) remplace aussi l'étape
    // caméra du Builder. Absent ou null = VTX seul.
    includes_camera: booleanValue("includes_camera").nullable().optional(),
    transmitter_type: nonEmptyText("transmitter_type"),
    video_system: nonEmptyText("video_system"),
    // Optionnel et nullable (voir video-ecosystem.ts) : analog, dji,
    // walksnail ou hdzero, cohérent avec video_system. Consommé par
    // checkVideoTransmitterFpvCameraCompatibility.
    video_ecosystem: videoEcosystemField,
    frequency_band: nonEmptyText("frequency_band"),
    // Nullable : les VTX numériques (HDZero, DJI...) ne publient pas de
    // nombre de canaux RF discret comparable aux VTX analogiques (bandes
    // A/B/E/Raceband) — voir la doc HDZero Race V3 (docs.hd-zero.com/race-v3),
    // qui ne mentionne aucun total de canaux. Affichage uniquement, non
    // consommé par une vérification de compatibilité.
    channel_count: positiveInteger("channel_count").nullable(),
    // Nullable : aucune source AliExpress fiable trouvée pour ce champ sur
    // les VTX vérifiés (titre d'annonce, détail API, fiche produit en
    // direct) — voir docs/video-transmitter-import-blocked-missing-specs.md.
    // Consommé par une vérification de compatibilité
    // (checkBatteryVideoTransmitterCompatibility) : la donnée manquante
    // produit un verdict "missing-data" explicite plutôt qu'un faux
    // compatible/incompatible (voir Priorité 5,
    // src/features/compatibility/compatibility-verdict.ts). Non pertinent
    // quand power_source = "regulated-fixed" (voir ce champ ci-dessous).
    min_battery_cells: positiveInteger("min_battery_cells").nullable(),
    max_battery_cells: positiveInteger("max_battery_cells").nullable(),
    // Nullable : distingue les VTX alimentés directement par la batterie
    // principale ("direct-battery", pour lesquels min/max_battery_cells a
    // un sens) de ceux alimentés par une tension régulée fixe/BEC
    // ("regulated-fixed", ex. RUSHFPV TINY TANK Nano à 5V fixe ou
    // SpeedyBee TX800 à 3.7-5.5V — plage non applicable, jamais un vrai
    // manque de donnée). Consommé par
    // checkBatteryVideoTransmitterCompatibility : "regulated-fixed" est
    // compatible par défaut avec n'importe quelle batterie, même raison
    // que le fix buzzer du 2026-09-18. Reste null quand la documentation
    // ne permet pas de trancher entre les deux catégories (ex. Eachine
    // TX805, Walksnail Avatar HD Mini VTX V3 : plage de tension publiée
    // sans préciser batterie directe ou BEC — voir l'audit VTX du
    // 2026-09-19) — non deviné à partir de la seule plage de tension.
    power_source: z.enum(["direct-battery", "regulated-fixed"]).nullable(),
    max_output_power_mw: positiveNumber("max_output_power_mw"),
    // Nullable : absent du titre des annonces vérifiées (ex. FT1573) et non
    // consommé par une vérification de compatibilité (seul
    // uart_count_required compte pour le budget UART FC/VTX) — affichage
    // uniquement.
    fc_connection: nonEmptyText("fc_connection").nullable(),
    // Nullable, même raison que min/max_battery_cells ci-dessus. Consommé
    // par checkFlightControllerRadioReceiverVideoTransmitterCompatibility et
    // checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility.
    // TODO(audit VTX 2026-09-19) : Walksnail Avatar HD Mini VTX V3 reste
    // null ici — 4 sources vérifiées (caddxfpv.com, team-blacksheep.com,
    // pyrodrone.com, oscarliang.com) ne précisent aucun nombre de pins/
    // protocole UART requis. Non fabriqué. Revoir si une doc officielle
    // Walksnail plus détaillée apparaît.
    uart_count_required: positiveInteger("uart_count_required").nullable(),
    // Nullable, même raison. Consommé par
    // checkVideoTransmitterVideoAntennaCompatibility.
    antenna_connector: nonEmptyText("antenna_connector").nullable(),
    // Nullable : fonctionnalités additionnelles souvent absentes des fiches
    // produit (ni confirmées ni infirmées explicitement) — aucune valeur
    // inventée plutôt que de bloquer l'import. Non consommés par une
    // vérification de compatibilité (voir src/features/compatibility/).
    pit_mode_supported: booleanValue("pit_mode_supported").nullable(),
    microphone_supported: booleanValue("microphone_supported").nullable(),
    // Nullable : absent du titre des annonces vérifiées, même raison que
    // camera_weight_grams pour la caméra FPV — affichage uniquement.
    vtx_weight_grams: positiveNumber("vtx_weight_grams").nullable(),
  })
  .strict()
  .refine(
    (specifications) =>
      videoEcosystemMatchesVideoSystem(specifications.video_ecosystem, specifications.video_system),
    { message: VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE, path: ["video_ecosystem"] },
  )
  .refine(
    (specifications) =>
      specifications.min_battery_cells === null ||
      specifications.max_battery_cells === null ||
      specifications.max_battery_cells >= specifications.min_battery_cells,
    {
      message:
        "max_battery_cells doit être supérieur ou égal à min_battery_cells.",
      path: ["max_battery_cells"],
    },
  );

export type VideoTransmitterSpecifications = z.infer<
  typeof VideoTransmitterSpecificationsSchema
>;

export function parseVideoTransmitterSpecifications(
  input: unknown,
): VideoTransmitterSpecifications {
  return VideoTransmitterSpecificationsSchema.parse(input);
}

export function safeParseVideoTransmitterSpecifications(input: unknown) {
  return VideoTransmitterSpecificationsSchema.safeParse(input);
}
