"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "../../../i18n/navigation";
import { applyBuilderSelectionChange } from "./builder-selection-adapters";
import { selectFcEscStack } from "./builder-fc-esc-stack-selection";
import { useBuilderSelection } from "./builder-selection-provider";

/**
 * Writes this exact frame or stack into the current build (overriding
 * whatever was already picked for that slot, unconditionally — unlike the
 * compatibility-gated "Sélectionner ce composant" button) then jumps to
 * /builder. Relies on BuilderSelectionProvider already wrapping every
 * /builder/* route, including the detail page this button lives on.
 *
 * Only used for "frame" and the FC+ESC stack: every other category is
 * sanitized back out by useSanitizedBuilderSelection/
 * sanitizeBuilderSelectionIds whenever no frame is selected yet, since the
 * Builder's whole option-filtering model rebuilds the selection frame-first
 * and drops any downstream field it can't validate against what came
 * before. Setting e.g. a motor with no frame in place would silently
 * revert to empty the moment the dashboard mounts. See
 * ConfigureWithComponentLink for the other categories.
 */
export function ConfigureWithComponentButton({
  target,
  className,
}: {
  target:
    | { kind: "frame"; componentId: string }
    | { kind: "fc-esc-stack"; fcEscStackId: string };
  className?: string;
}) {
  const t = useTranslations("Builder.detail");
  const router = useRouter();
  const { selection, setSelection, isHydrated } = useBuilderSelection();

  const handleClick = () => {
    const nextSelection =
      target.kind === "fc-esc-stack"
        ? selectFcEscStack(selection, target.fcEscStackId)
        : applyBuilderSelectionChange(selection, "frame", target.componentId);

    setSelection(nextSelection);
    router.push("/builder");
  };

  return (
    <button
      type="button"
      disabled={!isHydrated}
      onClick={handleClick}
      className={
        className ??
        "byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm disabled:cursor-wait disabled:opacity-60"
      }
    >
      {target.kind === "fc-esc-stack"
        ? t("configureWithStack")
        : t("configureWithComponent")}
    </button>
  );
}
