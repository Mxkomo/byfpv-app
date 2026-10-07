// "Is this antenna already in the catalog?" — same brand, same connector, no
// other polarization, and every family word of the catalog model written in
// the candidate's name (connector/polarization/frequency words and lengths
// are not family words). Shared by the discovery of review lots and the
// publication guard.

import { normalizeQuote, parseSpecQuote } from "../spec-quote-parsing/spec-quote-parsers";

export type CatalogAntennaIdentity = { brand: string; model: string; connector: string; polarization: string | null };

const VARIANT_WORDS = new Set(["mmcx", "sma", "rp", "rpsma", "ufl", "u.fl", "ipex", "ipx", "rhcp", "lhcp", "linear", "5.8g", "5.8ghz", "5.8", "ghz", "antenna", "antennas"]);

function tokens(text: string) {
  return normalizeQuote(text).split(/[^a-z0-9.]+/).filter(Boolean);
}

function single(field: "connector" | "polarization", text: string): string | null {
  const parsed = parseSpecQuote(field, text);
  return parsed.kind === "value" ? (parsed.value as string) : null;
}

export function catalogAntennaIdentity(row: { brand: string; model: string; specifications: Record<string, unknown> }): CatalogAntennaIdentity {
  const connectorText = typeof row.specifications.connector_type === "string" ? row.specifications.connector_type : "";
  const polarizationText = typeof row.specifications.polarization === "string" ? row.specifications.polarization : row.model;
  return {
    brand: row.brand,
    model: row.model,
    connector: single("connector", connectorText) ?? connectorText.toLowerCase(),
    polarization: single("polarization", polarizationText) ?? single("polarization", row.model),
  };
}

export function findCatalogDuplicate(
  catalog: readonly CatalogAntennaIdentity[],
  candidate: { brand: string; name: string; connector: string; polarization: string | null },
) {
  const nameTokens = new Set(tokens(candidate.name));
  return (
    catalog.find((component) => {
      if (normalizeQuote(component.brand) !== normalizeQuote(candidate.brand)) return false;
      if (component.connector !== candidate.connector) return false;
      if (component.polarization && candidate.polarization && component.polarization !== candidate.polarization) return false;
      const words = tokens(component.model).filter((token) => !VARIANT_WORDS.has(token) && !/^\d+mm$/.test(token));
      // A lone digit is part of how a family is written ("Lollipop 4 V4" is
      // sold as "Lollipop V4") — unless it is what tells the family apart
      // ("AXII 2" vs "AXII Duality").
      const named = words.filter((token) => !/^\d$/.test(token));
      const family = named.length >= 2 ? named : words;
      return family.length > 0 && family.every((token) => nameTokens.has(token));
    }) ?? null
  );
}
