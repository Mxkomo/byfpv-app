// Integrated receiver / VTX of a whoop AIO fiche: what the review says about
// their presence. A 3in1 board (FC + ESC + receiver, for a digital system)
// has no VTX; the reviewer declares it ONCE for the whole part ("Pas de VTX
// intégré"), which marks every field of the part « Non applicable ». Pure:
// the repository writes, the publication reads (review-candidate-publication
// /aio-bundle-roles.ts).
//
//   absent        every field of the part is « Non applicable »;
//   present       at least one field keeps a value, none is « Non applicable »;
//   undetermined  no kept value and no « Non applicable » (all unknown or
//                 undecided): the review does not say whether the board has it;
//   inconsistent  « Non applicable » on some fields only — refused at
//                 validation (a VTX cannot be absent for its band and present
//                 for its power).

import type { SpecQuoteField } from "../spec-quote-parsing/spec-quote-parsers";
import type { ReviewCandidateCategory } from "./review-candidate-fields";
import type { ReviewCandidateField } from "./review-candidate-types";

export type AioIntegratedPart = "receiver" | "vtx";

export type AioIntegratedPartState = "absent" | "present" | "undetermined" | "inconsistent";

export const AIO_INTEGRATED_PARTS: Readonly<
  Record<AioIntegratedPart, { label: string; absentLabel: string; fields: readonly SpecQuoteField[] }>
> = {
  receiver: {
    label: "Récepteur intégré",
    absentLabel: "Pas de récepteur intégré",
    fields: ["receiverProtocol", "receiverFrequencyMhz"],
  },
  vtx: {
    label: "VTX intégré",
    absentLabel: "Pas de VTX intégré",
    fields: ["vtxFrequencyMhz", "vtxOutputPowerMw", "vtxAntenna"],
  },
};

export const AIO_INTEGRATED_PART_NAMES = Object.keys(AIO_INTEGRATED_PARTS) as AioIntegratedPart[];

export function isAioIntegratedPart(value: string): value is AioIntegratedPart {
  return Object.prototype.hasOwnProperty.call(AIO_INTEGRATED_PARTS, value);
}

export function aioIntegratedPartOf(field: string): AioIntegratedPart | null {
  return AIO_INTEGRATED_PART_NAMES.find((part) => AIO_INTEGRATED_PARTS[part].fields.includes(field as SpecQuoteField)) ?? null;
}

const KEPT = new Set(["accepted", "corrected", "unsourced"]);

type FieldDecision = Pick<ReviewCandidateField, "field" | "decision">;

function partFields<T extends FieldDecision>(fields: readonly T[], part: AioIntegratedPart) {
  return fields.filter((field) => AIO_INTEGRATED_PARTS[part].fields.includes(field.field as SpecQuoteField));
}

export function aioIntegratedPartState(fields: readonly FieldDecision[], part: AioIntegratedPart): AioIntegratedPartState {
  const own = partFields(fields, part);
  const notApplicable = own.filter((field) => field.decision === "not-applicable").length;
  if (own.length > 0 && notApplicable === own.length) return "absent";
  if (notApplicable > 0) return "inconsistent";
  return own.some((field) => field.decision !== null && KEPT.has(field.decision)) ? "present" : "undetermined";
}

// "Pas de VTX intégré": the fields to mark « Non applicable », or a refusal
// when a field of the part already keeps a value (the reviewer cancels that
// decision first: a declaration never erases a decision silently).
export function planAioPartAbsence(
  category: ReviewCandidateCategory,
  fields: readonly FieldDecision[],
  part: AioIntegratedPart,
): { ok: true; fields: string[] } | { ok: false; error: "not-aio" | "part-has-values"; detail?: string } {
  if (category !== "aio") return { ok: false, error: "not-aio" };
  const own = partFields(fields, part);
  const kept = own.filter((field) => field.decision !== null && KEPT.has(field.decision));
  if (kept.length) return { ok: false, error: "part-has-values", detail: kept.map((field) => field.field).join(", ") };
  return { ok: true, fields: own.filter((field) => field.decision !== "not-applicable").map((field) => field.field) };
}

// Validation of an AIO fiche: the parts declared « Non applicable » on some
// fields only.
export function inconsistentAioParts(category: ReviewCandidateCategory, fields: readonly FieldDecision[]): AioIntegratedPart[] {
  if (category !== "aio") return [];
  return AIO_INTEGRATED_PART_NAMES.filter((part) => aioIntegratedPartState(fields, part) === "inconsistent");
}
