import { z } from "zod";

const positiveNumber = (fieldName: string) =>
  z
    .number({
      error: `${fieldName} doit être un nombre.`,
    })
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

export const VideoAntennaSpecificationsSchema = z
  .object({
    // Nullable (2026-10-07) : la revue semi-automatique publie des antennes
    // dont seuls la bande, le connecteur et la polarisation sont prouvés ;
    // type, gain et longueur ne sont pas toujours publiés par les sources.
    // Aucune valeur inventée plutôt que de bloquer la publication ; aucun
    // n'est consommé par une vérification de compatibilité.
    antenna_type: nonEmptyText("antenna_type").nullable(),
    frequency_band: nonEmptyText("frequency_band"),
    // Nullable (2026-10-08) : une page qui ne dit pas la polarisation (ou ne
    // la donne que dans une liste d'options « LHCP | RHCP ») laisse le champ
    // revu « Inconnu ». Aucune valeur inventée : l'antenne est publiée sans
    // polarisation, affichée « Non communiqué ». Non consommée par le moteur
    // de compatibilité (seul l'avertissement des lunettes la lit, qui dit
    // alors de vérifier la polarisation sur l'antenne).
    polarization: nonEmptyText("polarization").nullable(),
    connector_type: nonEmptyText("connector_type"),
    gain_dbi: positiveNumber("gain_dbi").nullable(),
    // Nullable : impédance et VSWR sont des caractéristiques mesurées en
    // laboratoire, rarement publiées par les vendeurs AliExpress sur les
    // antennes d'entrée/milieu de gamme — aucune valeur inventée plutôt que
    // de bloquer l'import. Non consommés par une vérification de
    // compatibilité (voir src/features/compatibility/).
    impedance_ohms: positiveNumber("impedance_ohms").nullable(),
    vswr: z
      .number({
        error: "vswr doit être un nombre.",
      })
      .min(1, "vswr doit être supérieur ou égal à 1.")
      .nullable(),
    // Nullable : la puissance d'entrée maximale n'est publiée ni par le
    // fabricant (Lumenier.com) ni par les revendeurs détaillés (Pyrodrone)
    // pour les antennes FPV grand public — aucune valeur inventée plutôt
    // que de bloquer l'import. Non consommé par une vérification de
    // compatibilité.
    max_input_power_watts: positiveNumber("max_input_power_watts").nullable(),
    // Nullable : ne s'applique structurellement pas aux antennes à
    // connecteur direct SMA/RP-SMA (vissées directement, sans pigtail
    // coaxial séparé) — seules les variantes MMCX/U.FL ont un pigtail
    // documenté. Non consommé par une vérification de compatibilité.
    cable_length_mm: positiveNumber("cable_length_mm").nullable(),
    // Nullable : même raison que antenna_type ci-dessus.
    antenna_length_mm: positiveNumber("antenna_length_mm").nullable(),
    // Nullable : le "style de montage" (au sens fixation du corps de
    // l'antenne, distinct du connecteur RF) n'est jamais documenté par les
    // fabricants d'antennes FPV compactes — même raison que ci-dessus.
    mounting_style: nonEmptyText("mounting_style").nullable(),
    // Nullable : aucune antenne FPV grand public consultée ne publie de
    // certification IP/résistance aux intempéries — même raison.
    weather_resistant: booleanValue("weather_resistant").nullable(),
    // Nullable : non publié par certains fabricants haut de gamme (ex.
    // TrueRC X-AIR, marqué "à compléter" sur truerc.com) ni par certains
    // revendeurs pour des modèles compacts (ex. RushFPV Cherry Stubby,
    // absent sur rushfpv.net/pyrodrone.com/wrekd.com) — aucune valeur
    // inventée plutôt que de bloquer l'import. Non consommé par une
    // vérification de compatibilité.
    antenna_weight_grams: positiveNumber("antenna_weight_grams").nullable(),
  })
  .strict();

export type VideoAntennaSpecifications = z.infer<
  typeof VideoAntennaSpecificationsSchema
>;

export function parseVideoAntennaSpecifications(
  input: unknown,
): VideoAntennaSpecifications {
  return VideoAntennaSpecificationsSchema.parse(input);
}

export function safeParseVideoAntennaSpecifications(input: unknown) {
  return VideoAntennaSpecificationsSchema.safeParse(input);
}
