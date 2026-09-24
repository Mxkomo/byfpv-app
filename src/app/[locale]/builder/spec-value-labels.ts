import type { BuilderWeightLabels } from "../../../features/builder/builder-result";

// Libellés de valeurs de specs communs à toutes les pages (namespace
// SpecValue des messages) : à construire depuis useTranslations("SpecValue")
// côté client ou getTranslations("SpecValue") côté serveur, puis à passer
// aux fonctions de formatage (formatBuilderWeight…) ou aux adaptateurs de
// sélection, qui n'ont pas accès aux traductions eux-mêmes.
type SpecValueTranslator = (
  key: "notSpecified" | "inches" | "weightUnknown" | "weightPartial" | "unknownPrice",
  values?: Record<string, string | number>,
) => string;

export type SpecValueLabels = Readonly<{
  notSpecified: string;
  unknownPrice: string;
  inches: (value: number | string) => string;
  weight: BuilderWeightLabels;
}>;

export function createSpecValueLabels(t: SpecValueTranslator): SpecValueLabels {
  return {
    notSpecified: t("notSpecified"),
    unknownPrice: t("unknownPrice"),
    inches: (value) => t("inches", { value: String(value) }),
    weight: {
      unknown: t("weightUnknown"),
      partial: (knownWeight) => t("weightPartial", { knownWeight }),
    },
  };
}

// Valeurs par défaut (français) pour les appels qui n'ont pas de
// traductions sous la main (tests, code partagé historique).
export const FRENCH_SPEC_VALUE_LABELS: SpecValueLabels = {
  notSpecified: "Non communiqué",
  unknownPrice: "Prix inconnu",
  inches: (value) => `${value} pouces`,
  weight: {
    unknown: "Poids inconnu",
    partial: (knownWeight) =>
      `Poids partiel — certains composants non renseignés (${knownWeight} connus)`,
  },
};
