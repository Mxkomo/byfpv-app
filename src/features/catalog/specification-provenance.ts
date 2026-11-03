// Provenance of a published specification value, from
// components.specification_provenance (contract of the review→catalog
// publication: src/server/review-candidates/review-candidate-provenance.ts).
// A field absent from the map is a proved (or human-confirmed) value.

export type SpecificationProvenanceEntry =
  | { provenance: "unsourced"; justification: string | null }
  | { provenance: "erratum"; erratumId: string; proofUrl: string; proofQuote: string }
  // Read on retailer pages only, the manufacturer publishing nothing for
  // this exact product: a sourced value the engine may use, with every
  // source kept.
  | { provenance: "retailer"; sources: readonly RetailerSource[] }
  // Stated by the manufacturer (page, manual, or its own package photo,
  // described in the quote): a proved value like an absent entry, its
  // sources kept so the evidence stays next to the value.
  | { provenance: "manufacturer"; sources: readonly RetailerSource[] };

export type RetailerSource = Readonly<{ url: string; quote: string }>;

function parseRetailerSources(raw: unknown): RetailerSource[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const sources = raw.flatMap((item) => {
    const source = item as Record<string, unknown> | null;
    return typeof source?.url === "string" && typeof source.quote === "string"
      ? [{ url: source.url, quote: source.quote }]
      : [];
  });
  return sources.length === raw.length ? sources : null;
}

export type SpecificationProvenance = Readonly<Record<string, SpecificationProvenanceEntry>>;

export function parseSpecificationProvenance(raw: unknown): SpecificationProvenance {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const entries: Array<[string, SpecificationProvenanceEntry]> = [];
  for (const [field, value] of Object.entries(raw as Record<string, unknown>)) {
    const entry = value as Record<string, unknown> | null;
    if (entry?.provenance === "unsourced") {
      entries.push([field, { provenance: "unsourced", justification: typeof entry.justification === "string" ? entry.justification : null }]);
    } else if (
      entry?.provenance === "erratum" &&
      typeof entry.erratumId === "string" &&
      typeof entry.proofUrl === "string" &&
      typeof entry.proofQuote === "string"
    ) {
      entries.push([field, { provenance: "erratum", erratumId: entry.erratumId, proofUrl: entry.proofUrl, proofQuote: entry.proofQuote }]);
    } else if (entry?.provenance === "retailer" || entry?.provenance === "manufacturer") {
      const sources = parseRetailerSources(entry.sources);
      if (sources) entries.push([field, { provenance: entry.provenance, sources }]);
    }
  }
  return Object.fromEntries(entries) as SpecificationProvenance;
}

// What the compatibility engine may use: an unsourced value is missing data
// (never a "compatible"/"incompatible" verdict founded on it).
export function withUnsourcedAsMissing<T extends Record<string, unknown>>(
  specifications: T,
  provenance: SpecificationProvenance | undefined,
): { [K in keyof T]: T[K] | null } {
  if (!provenance) return specifications;
  const result: Record<string, unknown> = { ...specifications };
  for (const [field, entry] of Object.entries(provenance)) {
    if (entry.provenance === "unsourced" && field in result) result[field] = null;
  }
  return result as { [K in keyof T]: T[K] | null };
}
