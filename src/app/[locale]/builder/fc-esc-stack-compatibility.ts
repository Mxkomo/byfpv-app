import type { CatalogFcEscStack } from "../../../features/catalog/get-fc-esc-stacks";
import { checkBatteryEscCompatibility } from "../../../features/compatibility/battery-esc-compatibility";
import { checkBatteryFlightControllerCompatibility } from "../../../features/compatibility/battery-flight-controller-compatibility";
import { normalizeMountPatternMm } from "../../../features/compatibility/normalize-mount-pattern";
import {
  resolveCompatibilityMessage,
  type CompatTranslator,
} from "../../../features/compatibility/resolve-compatibility-message";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export type FcEscStackCompatibility = Readonly<{
  status: "compatible" | "incompatible" | "indeterminate";
  messages: string[];
}>;

function result(messages: string[], hasMissingPrerequisite: boolean, t: CompatTranslator): FcEscStackCompatibility {
  if (messages.length > 0) return { status: "incompatible", messages };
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
  let hasMissingPrerequisite = false;

  if (
    normalizeMountPatternMm(fc.mount_pattern_mm) !==
      normalizeMountPatternMm(esc.mount_pattern_mm) ||
    (stack.mountPatternMm !== undefined &&
      normalizeMountPatternMm(stack.mountPatternMm) !==
        normalizeMountPatternMm(fc.mount_pattern_mm))
  ) {
    messages.push(t("Compat.FC_ESC_STACK_MOUNT_MISMATCH"));
  }
  if (Math.max(fc.min_battery_cells, esc.min_battery_cells) > Math.min(fc.max_battery_cells, esc.max_battery_cells)) {
    messages.push(t("Compat.FC_ESC_STACK_CELL_RANGE_NO_OVERLAP"));
  }
  if (esc.motor_output_count < 4 || fc.motor_output_count < 4) {
    messages.push(t("Compat.FC_ESC_STACK_INSUFFICIENT_MOTOR_OUTPUTS_GENERAL"));
  }

  const frame = catalogs.frames.find((item) => item.id === selection.frameId);
  if (!frame) {
    hasMissingPrerequisite = true;
  } else if (
    !frame.specifications.stack_mount_patterns_mm.some(
      (pattern) =>
        normalizeMountPatternMm(pattern) ===
        normalizeMountPatternMm(stack.mountPatternMm),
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
    const escResult = checkBatteryEscCompatibility(battery.specifications, esc);
    const fcResult = checkBatteryFlightControllerCompatibility(battery.specifications, fc);
    if (!escResult.compatible) messages.push(resolveCompatibilityMessage(t, escResult));
    if (!fcResult.compatible) messages.push(resolveCompatibilityMessage(t, fcResult));
  }

  // Le nombre de sorties moteur de la stack est déjà vérifié ci-dessus
  // (FC_ESC_STACK_INSUFFICIENT_MOTOR_OUTPUTS_GENERAL) contre le seuil fixe
  // de 4 (le Builder ne modélise que des quads : le moteur sélectionné ne
  // porte aucune notion de "quantité", seulement des specs par unité), donc
  // il n'y a rien de plus à vérifier une fois un moteur choisi — seule sa
  // présence conditionne encore le statut "indeterminate" en son absence.
  if (!catalogs.motors.some((item) => item.id === selection.motorId)) {
    hasMissingPrerequisite = true;
  }

  return result(messages, hasMissingPrerequisite, t);
}
