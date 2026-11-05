// Roles of the bundle a VALIDATED AIO review fiche publishes to
// (component_bundles, integration_mode 'aio'): always flight-controller +
// esc, plus radio-receiver / video-transmitter only when the review keeps a
// value for that integrated part. A part the reviewer declared absent
// (« Pas de VTX intégré », review-candidate-integrated.ts) gets no item, so
// the Builder asks for a separate VTX or digital system
// (builder-integrated-coverage.ts). A part the review leaves undetermined
// blocks the fiche: publishing it without an item would claim the board has
// none.

import type { ComponentBundleAioItemRole, ComponentBundleItemRole } from "../../features/catalog/component-bundle";
import { AIO_INTEGRATED_PARTS, aioIntegratedPartState, type AioIntegratedPart } from "../review-candidates/review-candidate-integrated";
import type { ReviewCandidateField } from "../review-candidates/review-candidate-types";

export type AioBundleRole = ComponentBundleItemRole | ComponentBundleAioItemRole;

const PART_ROLES: Record<AioIntegratedPart, ComponentBundleAioItemRole> = {
  receiver: "radio-receiver",
  vtx: "video-transmitter",
};

export function planAioBundleRoles(
  fields: readonly Pick<ReviewCandidateField, "field" | "decision">[],
): { ok: true; roles: AioBundleRole[] } | { ok: false; reasons: string[] } {
  const roles: AioBundleRole[] = ["flight-controller", "esc"];
  const reasons: string[] = [];
  for (const part of Object.keys(PART_ROLES) as AioIntegratedPart[]) {
    const state = aioIntegratedPartState(fields, part);
    const { label, absentLabel } = AIO_INTEGRATED_PARTS[part];
    if (state === "present") roles.push(PART_ROLES[part]);
    else if (state === "undetermined") reasons.push(`${label} : présence non déterminée (aucune valeur retenue, ni « ${absentLabel} »)`);
    else if (state === "inconsistent") reasons.push(`${label} : « Non applicable » sur une partie des champs seulement`);
  }
  return reasons.length ? { ok: false, reasons } : { ok: true, roles };
}
