import type { CatalogFcEscStack } from "../../features/catalog/get-fc-esc-stacks";
import { checkBatteryEscCompatibility } from "../../features/compatibility/battery-esc-compatibility";
import { checkBatteryFlightControllerCompatibility } from "../../features/compatibility/battery-flight-controller-compatibility";
import { normalizeCompatibilityString } from "../../features/compatibility/normalize-compatibility-string";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export type FcEscStackCompatibility = Readonly<{
  status: "compatible" | "incompatible" | "indeterminate";
  messages: string[];
}>;

function result(messages: string[], hasMissingPrerequisite: boolean): FcEscStackCompatibility {
  if (messages.length > 0) return { status: "incompatible", messages };
  return hasMissingPrerequisite
    ? { status: "indeterminate", messages: ["Sélectionnez les composants manquants pour vérifier entièrement cette stack."] }
    : { status: "compatible", messages: ["Stack compatible avec la configuration sélectionnée."] };
}

export function evaluateFcEscStackCompatibility({
  stack,
  selection,
  catalogs,
}: {
  stack: CatalogFcEscStack;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}): FcEscStackCompatibility {
  const fc = stack.flightControllerSpecifications;
  const esc = stack.escSpecifications;
  if (!fc || !esc) {
    return {
      status: "indeterminate",
      messages: ["Les snapshots techniques de la stack sont incomplets."],
    };
  }
  const messages: string[] = [];
  let hasMissingPrerequisite = false;

  if (
    normalizeCompatibilityString(fc.mount_pattern_mm) !==
      normalizeCompatibilityString(esc.mount_pattern_mm) ||
    (stack.mountPatternMm !== undefined &&
      normalizeCompatibilityString(stack.mountPatternMm) !==
        normalizeCompatibilityString(fc.mount_pattern_mm))
  ) {
    messages.push("Les montages FC, ESC et bundle ne sont pas cohérents.");
  }
  if (Math.max(fc.min_battery_cells, esc.min_battery_cells) > Math.min(fc.max_battery_cells, esc.max_battery_cells)) {
    messages.push("Les plages de cellules FC et ESC ne se recoupent pas.");
  }
  if (esc.motor_output_count < 4 || fc.motor_output_count < 4) {
    messages.push("Une stack quad doit disposer d'au moins quatre sorties moteur côté FC et ESC.");
  }

  const frame = catalogs.frames.find((item) => item.id === selection.frameId);
  if (!frame) {
    hasMissingPrerequisite = true;
  } else if (
    !frame.specifications.stack_mount_patterns_mm.some(
      (pattern) =>
        normalizeCompatibilityString(pattern) ===
        normalizeCompatibilityString(stack.mountPatternMm),
    )
  ) {
    messages.push(`La frame ne prend pas en charge le montage ${stack.mountPatternMm} de la stack.`);
  }

  const battery = catalogs.batteries.find((item) => item.id === selection.batteryId);
  if (!battery) {
    hasMissingPrerequisite = true;
  } else {
    const escResult = checkBatteryEscCompatibility(battery.specifications, esc);
    const fcResult = checkBatteryFlightControllerCompatibility(battery.specifications, fc);
    if (!escResult.compatible) messages.push(escResult.message);
    if (!fcResult.compatible) messages.push(fcResult.message);
  }

  const motor = catalogs.motors.find((item) => item.id === selection.motorId);
  if (!motor) {
    hasMissingPrerequisite = true;
  } else if (esc.motor_output_count < 4 || fc.motor_output_count < 4) {
    messages.push("Le nombre de sorties moteur de la stack est insuffisant.");
  }

  return result(messages, hasMissingPrerequisite);
}
