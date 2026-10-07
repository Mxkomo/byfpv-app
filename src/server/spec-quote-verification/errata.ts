// Documented errata: a writing mistake of a MANUFACTURER, copied by its
// retailers, that blocks a field everywhere ("Bandwidth: 5.5Hz-6.1GHz" on
// every TrueRC antenna page). Versioned with the code; every entry carries
// its proof — a source that writes the right value.
//
// Applies ONLY to the exact string (case and spacing included) on a fiche of
// the given brand, for the given field: never by analogy. The value obtained
// keeps a distinct provenance ("erratum documenté") in the review, with the
// proof. The pipeline's verifier does not use errata.

export const ERRATA_VERSION = 1;

export type Erratum = Readonly<{
  id: string;
  addedOn: string;
  brand: string;
  field: string;
  // The writing on the pages, exactly.
  exact: string;
  // How it should read; re-read by the field's own parser.
  corrected: string;
  value: unknown;
  proof: Readonly<{ url: string; quote: string; note: string }>;
}>;

export const ERRATA: readonly Erratum[] = [
  {
    id: "truerc-bandwidth-5.5hz-6.1ghz",
    addedOn: "2026-10-07",
    brand: "TrueRC",
    field: "frequencyRangeMhz",
    exact: "5.5Hz-6.1GHz",
    corrected: "5.5GHz-6.1GHz",
    value: { minMhz: 5500, maxMhz: 6100 },
    proof: {
      url: "https://www.studiosport.fr/antenne-core-58-mmcx90-85mm-truerc-a26298.html?variante=49084",
      quote: "Bande Passante 5.5 à 6.1 GHz",
      note: "TrueRC Core 5.8 MMCX90 85mm, source ajoutée sur L020 (lot-antennes-mmcx-2026-10)",
    },
  },
];

function sameBrand(a: string, b: string) {
  const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  return key(a) === key(b);
}

// The erratum that applies to this text for this fiche's brand and field.
export function findErratum(input: { brand: unknown; field: string; text: string }): Erratum | null {
  if (typeof input.brand !== "string") return null;
  const brand = input.brand;
  return ERRATA.find((erratum) => erratum.field === input.field && sameBrand(erratum.brand, brand) && input.text.includes(erratum.exact)) ?? null;
}

export function applyErratum(text: string, erratum: Erratum) {
  return text.split(erratum.exact).join(erratum.corrected);
}
