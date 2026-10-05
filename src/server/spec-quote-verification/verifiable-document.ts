// What the verifier and the attribution guards read of a source page. The
// densification collector's SourceDocument
// (experiments/densification-extraction/documents.ts) and the review tool's
// stored documents both provide it.
export type VerifiableDocument = {
  kind: "shopify" | "html";
  status: number;
  title: string;
  text: string;
  shopify?: { variants: ReadonlyArray<{ title: string }> };
};
