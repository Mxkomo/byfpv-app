// Publication of a VALIDATED review fiche to the public catalog (antennas):
// pure planning — the caller loads the fiche, the catalog and the image.
//
// Contract (review-candidate-provenance.ts):
//   - every kept value is published; a field the reviewer marked unknown /
//     not applicable is null (and blocks the fiche when the catalog schema
//     requires it: band, connector — polarization is nullable since
//     2026-10-08: published as null, left out of the name);
//   - "unsourced" and "erratum" values are published WITH their provenance
//     (components.specification_provenance): unverified / erratum + proof.
// Name: brand + short model (identity.model, short-model.ts) + connector +
// polarization (when known); no colour, no "Antenna -"; finished by
// catalog-naming.ts (brand's own name, casing of the brand's other names,
// "90°", "GHz").
// Guards: catalog schema, duplicates (slug, same antenna already in the
// catalog or earlier in the batch), a valid image on a CSP-allowed host.

import { VideoAntennaSpecificationsSchema, type VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import { formatFrequencyBandFromMhz } from "../../features/compatibility/parse-frequency-band";
import type { SpecificationProvenance, SpecificationProvenanceEntry } from "../../features/catalog/specification-provenance";
import { isAllowedCatalogImageUrl } from "../../lib/catalog-image-hosts";
import { ERRATA } from "../spec-quote-verification/errata";
import { reviewValueProvenance } from "../review-candidates/review-candidate-provenance";
import type { ReviewCandidateField } from "../review-candidates/review-candidate-types";
import { findCatalogDuplicate, type CatalogAntennaIdentity } from "./catalog-duplicates";
import { finishBrand, finishModel } from "./catalog-naming";

const CONNECTOR_LABELS: Record<string, string> = { sma: "SMA", "rp-sma": "RP-SMA", mmcx: "MMCX", "u.fl": "U.FL" };
const POLARIZATION_LABELS: Record<string, string> = { rhcp: "RHCP", lhcp: "LHCP", linear: "Linear" };
const NOT_NAME_WORDS = /^(?:antenna|antennas|antenne|fpv|grey|gray|black|red|blue|white|green|teal|yellow|orange|purple|pink|clear)$/i;

// review field → catalog specification field
const REVIEW_TO_CATALOG: Record<string, keyof VideoAntennaSpecifications> = {
  frequencyRangeMhz: "frequency_band",
  connector: "connector_type",
  polarization: "polarization",
};

export type PublicationInput = Readonly<{
  candidate: { id: string; category: string; status: string; identity: Record<string, unknown> };
  fields: readonly ReviewCandidateField[];
  imageUrl: string | null;
  imageCheck: { ok: true } | { ok: false; reason: string } | null;
  catalog: readonly CatalogAntennaIdentity[];
  takenSlugs: ReadonlySet<string>;
}>;

export type PlannedComponent = Readonly<{
  brand: string;
  model: string;
  slug: string;
  imageUrl: string;
  specifications: VideoAntennaSpecifications;
  specificationProvenance: SpecificationProvenance;
}>;

export type PublicationPlan = { ok: true; component: PlannedComponent } | { ok: false; reasons: string[] };

export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/°/g, "deg")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/\./g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function provenanceEntry(field: ReviewCandidateField): SpecificationProvenanceEntry | null {
  const provenance = reviewValueProvenance(field);
  if (provenance === "unsourced") return { provenance: "unsourced", justification: field.unsourcedJustification };
  if (provenance === "erratum") {
    const erratum = ERRATA.find((entry) => entry.id === field.erratumId);
    return erratum ? { provenance: "erratum", erratumId: erratum.id, proofUrl: erratum.proof.url, proofQuote: erratum.proof.quote } : null;
  }
  return null;
}

function keptValue(field: ReviewCandidateField | undefined) {
  if (!field) return null;
  return field.decision === "accepted" || field.decision === "corrected" || field.decision === "unsourced" ? field.decidedValue : null;
}

export function planReviewCandidatePublication(input: PublicationInput): PublicationPlan {
  const reasons: string[] = [];
  if (input.candidate.status !== "validated") reasons.push("fiche non validée");
  if (input.candidate.category !== "video-antenna") reasons.push(`catégorie ${input.candidate.category} non publiable par ce chemin`);

  const field = (name: string) => input.fields.find((candidate) => candidate.field === name);
  const range = keptValue(field("frequencyRangeMhz")) as { minMhz: number; maxMhz: number } | null;
  const connector = keptValue(field("connector")) as string | null;
  const polarization = keptValue(field("polarization")) as string | null;
  if (!range) reasons.push("schéma : bande de fréquence inconnue");
  if (!connector) reasons.push("schéma : connecteur inconnu");

  // A kept value must not contradict the fiche's variant key.
  const key = (input.candidate.identity.variant ?? {}) as Record<string, unknown>;
  if (connector && key.connector && key.connector !== connector) reasons.push(`connecteur ${connector} ≠ clé de variante ${String(key.connector)}`);
  if (polarization && key.polarization && key.polarization !== polarization) {
    reasons.push(`polarisation ${polarization} ≠ clé de variante ${String(key.polarization)}`);
  }

  const brand = finishBrand(String(input.candidate.identity.brand ?? ""));
  const shortModel = finishModel(
    String(input.candidate.identity.model ?? "")
      .split(/\s+/)
      .filter((word) => word && !NOT_NAME_WORDS.test(word) && word !== "-")
      .join(" "),
    input.catalog.filter((component) => finishBrand(component.brand).toLowerCase() === brand.toLowerCase()).map((component) => component.model),
  );
  const model = [shortModel, connector ? CONNECTOR_LABELS[connector] ?? connector : "", polarization ? POLARIZATION_LABELS[polarization] ?? polarization : ""]
    .filter(Boolean)
    .join(" ");
  const slug = slugify(`${brand} ${model}`);
  if (!brand || !shortModel) reasons.push("identité : marque ou modèle vide");
  if (input.takenSlugs.has(slug)) reasons.push(`doublon : le slug ${slug} existe déjà`);
  if (connector) {
    const duplicate = findCatalogDuplicate(input.catalog, { brand, name: `${brand} ${model}`, connector, polarization });
    if (duplicate) reasons.push(`doublon : déjà au catalogue sous « ${duplicate.brand} ${duplicate.model} »`);
  }

  if (!input.imageUrl) reasons.push("image : aucune image trouvée");
  else if (!isAllowedCatalogImageUrl(input.imageUrl)) reasons.push(`image : hôte non autorisé par la CSP (${new URL(input.imageUrl).host})`);
  else if (input.imageCheck && !input.imageCheck.ok) reasons.push(`image : ${input.imageCheck.reason}`);
  else if (!input.imageCheck) reasons.push("image : non vérifiée");

  const specifications = {
    antenna_type: null,
    frequency_band: range ? formatFrequencyBandFromMhz(range) : "",
    polarization: polarization ? POLARIZATION_LABELS[polarization] ?? polarization : null,
    connector_type: connector ? CONNECTOR_LABELS[connector] ?? connector : "",
    gain_dbi: null,
    impedance_ohms: null,
    vswr: null,
    max_input_power_watts: null,
    cable_length_mm: null,
    antenna_length_mm: null,
    mounting_style: null,
    weather_resistant: null,
    antenna_weight_grams: null,
  };
  const parsed = VideoAntennaSpecificationsSchema.safeParse(specifications);
  if (!parsed.success && reasons.every((reason) => !reason.startsWith("schéma"))) {
    reasons.push(`schéma : ${parsed.error.issues.map((issue) => issue.message).join(" ; ")}`);
  }

  const provenance: Record<string, SpecificationProvenanceEntry> = {};
  for (const [reviewField, catalogField] of Object.entries(REVIEW_TO_CATALOG)) {
    const reviewed = field(reviewField);
    const entry = reviewed ? provenanceEntry(reviewed) : null;
    if (entry) provenance[catalogField] = entry;
  }

  if (reasons.length || !parsed.success) return { ok: false, reasons };
  return { ok: true, component: { brand, model, slug, imageUrl: input.imageUrl!, specifications: parsed.data, specificationProvenance: provenance } };
}
