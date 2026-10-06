// Provenance of a reviewed field value: the contract the publication of a
// reviewed fiche to the catalog must follow (not built yet).
//
//   proved     the pipeline proved it and the reviewer validated it, or a
//              correction whose quote the parser re-reads;
//   confirmed  confirmed by the reviewer from a quote present in the source
//              (retained candidate, unreadable quote) or from the source's
//              structured variants;
//   unsourced  typed WITHOUT a source, with a justification: to be shown as
//              unverified on the site, and given to the compatibility engine
//              as MISSING data (never a "compatible"/"incompatible" verdict
//              founded on it);
//   none       unknown / not applicable / undecided.

import type { ReviewCandidateField } from "./review-candidate-types";

export type ReviewValueProvenance = "proved" | "confirmed" | "unsourced" | "none";

export function reviewValueProvenance(field: Pick<ReviewCandidateField, "decision" | "humanQuoteVerified" | "humanQuote">): ReviewValueProvenance {
  switch (field.decision) {
    case "unsourced":
      return "unsourced";
    case "accepted":
      // A plain validation keeps no quote; a retained candidate keeps the
      // claim's quote, unverified; a target-variant decision is verified.
      return field.humanQuote === null || field.humanQuoteVerified ? "proved" : "confirmed";
    case "corrected":
      return field.humanQuoteVerified ? "proved" : "confirmed";
    default:
      return "none";
  }
}

// The value the compatibility engine may use: an unsourced value is missing.
export function compatibilityValue(field: Pick<ReviewCandidateField, "decision" | "decidedValue" | "humanQuoteVerified" | "humanQuote">) {
  const provenance = reviewValueProvenance(field);
  return provenance === "proved" || provenance === "confirmed" ? field.decidedValue : null;
}
