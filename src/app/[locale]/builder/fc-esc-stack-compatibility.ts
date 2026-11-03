import type { CatalogFcEscStack } from "../../../features/catalog/get-fc-esc-stacks";
import { checkBatteryConnectorCompatibility } from "../../../features/compatibility/battery-connector-compatibility";
import { checkBatteryFcEscStackCompatibility } from "../../../features/compatibility/battery-fc-esc-stack-compatibility";
import { checkEscFlightControllerCompatibility } from "../../../features/compatibility/esc-flight-controller-compatibility";
import { areMountPatternsEquivalent } from "../../../features/compatibility/normalize-mount-pattern";
import {
  resolveCompatibilityMessage,
  type CompatTranslator,
} from "../../../features/compatibility/resolve-compatibility-message";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export type FcEscStackCompatibility = Readonly<{
  /** "warning" : compatible avec une réserve (ex. prise de batterie à
   * remplacer sur un câble à souder), la même que sur la page Résultat. */
  status: "compatible" | "warning" | "incompatible" | "indeterminate";
  messages: string[];
}>;

/** Le Builder ne modélise que des quadricoptères : un FC et un ESC à 3
 * sorties chacun sont "relativement" compatibles entre eux (voir
 * checkEscFlightControllerCompatibility ci-dessous), mais ne conviennent
 * pas à ce catalogue. Indépendant de toute donnée par composant — pas de
 * fonction canonique équivalente à réutiliser ici. */
const STACK_MINIMUM_MOTOR_OUTPUTS = 4;

function result(
  messages: string[],
  warnings: string[],
  hasMissingPrerequisite: boolean,
  t: CompatTranslator,
): FcEscStackCompatibility {
  if (messages.length > 0) return { status: "incompatible", messages };
  if (warnings.length > 0) {
    return {
      status: "warning",
      messages: hasMissingPrerequisite ? [...warnings, t("Compat.FC_ESC_STACK_SELECT_MISSING_TO_VERIFY")] : warnings,
    };
  }
  return hasMissingPrerequisite
    ? { status: "indeterminate", messages: [t("Compat.FC_ESC_STACK_SELECT_MISSING_TO_VERIFY")] }
    : { status: "compatible", messages: [t("Compat.FC_ESC_STACK_COMPATIBLE")] };
}

export function evaluateFcEscStackCompatibility({
  stack,
  selection,
  catalogs,
  t,
}: {
  stack: CatalogFcEscStack;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  t: CompatTranslator;
}): FcEscStackCompatibility {
  const fc = stack.flightControllerSpecifications;
  const esc = stack.escSpecifications;
  if (!fc || !esc) {
    return {
      status: "indeterminate",
      messages: [t("Compat.FC_ESC_STACK_INCOMPLETE_SNAPSHOT")],
    };
  }
  const messages: string[] = [];
  // Avertissements des règles canoniques (verdict "warning") : jamais
  // bloquants, mais affichés comme sur la page Résultat.
  const warnings: string[] = [];
  const collect = (outcome: { compatible: boolean; verdict?: string } & Parameters<typeof resolveCompatibilityMessage>[1]) => {
    if (outcome.verdict === "warning") warnings.push(resolveCompatibilityMessage(t, outcome));
    else if (!outcome.compatible) messages.push(resolveCompatibilityMessage(t, outcome));
  };
  let hasMissingPrerequisite = false;

  // Motif de montage ET nombre de sorties moteur entre l'ESC et le FC de
  // la stack : délègue à la règle canonique partagée avec la sélection
  // ESC/FC autonome (même tolérance de notation décimale sur le motif,
  // même comparaison "le FC fournit-il assez de sorties pour l'ESC").
  const escFlightControllerResult = checkEscFlightControllerCompatibility(
    esc,
    fc,
  );
  collect(escFlightControllerResult);

  // Motif propre déclaré par le bundle (stack.mountPatternMm) : une
  // troisième donnée, distincte du motif FC et du motif ESC pris
  // individuellement, qu'aucune règle canonique ne connaît (elle ne
  // s'applique qu'aux stacks). Vérifiée séparément.
  if (
    stack.mountPatternMm !== undefined &&
    !areMountPatternsEquivalent(stack.mountPatternMm, fc.mount_pattern_mm)
  ) {
    messages.push(t("Compat.FC_ESC_STACK_MOUNT_MISMATCH"));
  }

  // Cohérence interne de la stack : les plages de cellules du FC et de
  // l'ESC doivent se recouper, indépendamment de toute batterie
  // sélectionnée (une stack aux plages FC/ESC contradictoires serait
  // invendable quelle que soit la batterie choisie). Aucune règle
  // canonique ne couvre cette question "les deux plages se recoupent-elles
  // entre elles" — checkBatteryFcEscStackCompatibility ci-dessous vérifie
  // une batterie précise contre chaque plage, pas les deux plages entre
  // elles.
  if (Math.max(fc.min_battery_cells, esc.min_battery_cells) > Math.min(fc.max_battery_cells, esc.max_battery_cells)) {
    messages.push(t("Compat.FC_ESC_STACK_CELL_RANGE_NO_OVERLAP"));
  }

  // Seuil fixe de sorties moteur (voir STACK_MINIMUM_MOTOR_OUTPUTS) :
  // seulement pertinent quand la comparaison relative FC/ESC ci-dessus n'a
  // rien signalé, pour ne jamais produire un second message pour la même
  // cause racine (ex. FC à 3 sorties pour un ESC qui en demande 4 : déjà
  // couvert par escFlightControllerResult, motorOutputCountFits false).
  if (
    escFlightControllerResult.motorOutputCountFits &&
    (esc.motor_output_count < STACK_MINIMUM_MOTOR_OUTPUTS ||
      fc.motor_output_count < STACK_MINIMUM_MOTOR_OUTPUTS)
  ) {
    messages.push(t("Compat.FC_ESC_STACK_INSUFFICIENT_MOTOR_OUTPUTS_GENERAL"));
  }

  const frame = catalogs.frames.find((item) => item.id === selection.frameId);
  if (!frame) {
    hasMissingPrerequisite = true;
  } else if (
    !frame.specifications.stack_mount_patterns_mm.some((pattern) =>
      areMountPatternsEquivalent(pattern, stack.mountPatternMm),
    )
  ) {
    messages.push(
      t("Compat.FC_ESC_STACK_FRAME_MOUNT_NOT_SUPPORTED", {
        mountPattern: stack.mountPatternMm,
      }),
    );
  }

  const battery = catalogs.batteries.find((item) => item.id === selection.batteryId);
  if (!battery) {
    hasMissingPrerequisite = true;
  } else {
    // Délègue à la règle canonique dédiée à ce trio (déjà utilisée par la
    // page Résultat — voir builder-result.ts) au lieu de deux appels
    // séparés batterie↔ESC / batterie↔FC : un seul message combiné quand
    // les deux plages sont hors limite, comme sur le Résultat, plutôt que
    // deux messages distincts comme précédemment sur cette page (les deux
    // pages affichaient jusqu'ici un texte différent pour la même
    // situation). Un champ manquant (verdict "missing-data") est traité
    // comme un prérequis non encore vérifiable plutôt que comme une
    // incompatibilité ferme.
    const batteryResult = checkBatteryFcEscStackCompatibility(
      battery.specifications,
      fc,
      esc,
    );
    if (batteryResult.verdict === "missing-data") {
      hasMissingPrerequisite = true;
    } else {
      collect(batteryResult);
    }
  }

  // Battery plug ↔ the stack ESC's lead or the AIO's soldered plug, only
  // when both sides are known (null otherwise: no message, no block). A
  // plug to swap on a pigtail is a warning: shown, never blocking.
  if (battery) {
    const connectorResult = checkBatteryConnectorCompatibility(
      battery.specifications.connector_type,
      [
        { connector: esc.power_connector_type, mounting: esc.power_connector_mounting },
        { connector: fc.battery_connector, mounting: fc.battery_connector_mounting },
      ],
    );
    if (connectorResult) collect(connectorResult);
  }

  if (!catalogs.motors.some((item) => item.id === selection.motorId)) {
    hasMissingPrerequisite = true;
  }

  return result(messages, warnings, hasMissingPrerequisite, t);
}
