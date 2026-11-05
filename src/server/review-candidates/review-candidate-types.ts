import type { ReviewCandidateCategory } from "./review-candidate-fields";

export type ReviewCandidateStatus = "pending" | "in-review" | "validated" | "rejected";

export type ReviewFieldStatus =
  | "proved-manufacturer"
  | "proved-2-sources"
  | "proved-1"
  | "rejected-candidate"
  | "conflict"
  | "missing";

// "unsourced": a value typed WITHOUT a source, on a field the pipeline found
// nothing for, with a mandatory justification — never a proved value.
export type ReviewFieldDecision = "accepted" | "corrected" | "unknown" | "not-applicable" | "unsourced";

export type ReviewCandidateClaim = Readonly<{
  documentId: string;
  value: unknown;
  quote: string;
  quoteStart: number | null;
  quoteEnd: number | null;
  verdict: "accepted" | "rejected";
  reason: string | null;
}>;

export type ReviewCandidateDocument = Readonly<{
  id: string;
  sourceKey: string;
  url: string;
  domain: string;
  role: "manufacturer" | "retailer";
  httpStatus: number;
  text: string;
  textSha256: string;
  fetchedAt: Date;
  // Structured Shopify variant titles (product JSON), null for an HTML page.
  variantTitles: readonly string[] | null;
}>;

export type ReviewCandidateField = Readonly<{
  id: string;
  field: string;
  position: number;
  compatibility: boolean;
  consolidatedStatus: ReviewFieldStatus;
  consolidatedValue: unknown;
  claims: readonly ReviewCandidateClaim[];
  decision: ReviewFieldDecision | null;
  decidedValue: unknown;
  humanQuote: string | null;
  humanQuoteDocumentId: string | null;
  humanQuoteVerified: boolean | null;
  unsourcedJustification: string | null;
  // Documented erratum the value was read through (errata.ts), if any.
  erratumId: string | null;
  decidedAt: Date | null;
}>;

export type ReviewCandidateSummary = Readonly<{
  id: string;
  batch: string;
  category: ReviewCandidateCategory;
  targetLabel: string;
  status: ReviewCandidateStatus;
  reviewStartedAt: Date | null;
  reviewFinishedAt: Date | null;
  fieldCount: number;
  decidedCount: number;
  provedCount: number;
  documentCount: number;
  reviewSeconds: number | null;
}>;

export type ReviewCandidateDetail = Readonly<{
  candidate: ReviewCandidateSummary & Readonly<{ identity: Record<string, unknown> }>;
  documents: readonly ReviewCandidateDocument[];
  fields: readonly ReviewCandidateField[];
}>;

export type ReviewFieldDecisionWrite = Readonly<{
  decision: ReviewFieldDecision;
  decidedValue: unknown;
  humanQuote: string | null;
  humanQuoteDocumentId: string | null;
  humanQuoteVerified: boolean | null;
  unsourcedJustification?: string | null;
  erratumId?: string | null;
  eventPayload: Record<string, unknown>;
}>;

export class ReviewCandidateError extends Error {
  constructor(
    readonly code:
      | "not-found"
      | "not-in-review"
      | "unknown-field"
      | "fields-undecided"
      | "rejection-note-required"
      | "aio-part-has-values"
      | "aio-part-partly-absent"
      | "invalid-action",
    message: string,
  ) {
    super(message);
    this.name = "ReviewCandidateError";
  }
}
