import { describe, expect, it } from "vitest";
import type { ReviewCandidateField } from "../review-candidates/review-candidate-types";
import { planReviewCandidatePublication, slugify, type PublicationInput } from "./review-candidate-publication";

function field(name: string, overrides: Partial<ReviewCandidateField>): ReviewCandidateField {
  return {
    id: name,
    field: name,
    position: 0,
    compatibility: true,
    consolidatedStatus: "proved-1",
    consolidatedValue: null,
    claims: [],
    decision: "accepted",
    decidedValue: null,
    humanQuote: null,
    humanQuoteDocumentId: null,
    humanQuoteVerified: null,
    unsourcedJustification: null,
    erratumId: null,
    decidedAt: null,
    ...overrides,
  };
}

const base: PublicationInput = {
  candidate: { id: "c1", category: "video-antenna", status: "validated", identity: { brand: "TrueRC", model: "CORE 5.8GHz 90° 85mm", variant: { connector: "mmcx", polarization: "lhcp" } } },
  fields: [
    field("frequencyRangeMhz", { decidedValue: { minMhz: 5500, maxMhz: 6100 } }),
    field("connector", { decidedValue: "mmcx" }),
    field("polarization", { decidedValue: "lhcp" }),
  ],
  imageUrl: "https://cdn.shopify.com/s/files/1/core.jpg",
  imageCheck: { ok: true },
  catalog: [],
  takenSlugs: new Set(),
};
const withFields = (fields: ReviewCandidateField[]) => ({ ...base, fields });
const reasons = (plan: ReturnType<typeof planReviewCandidatePublication>) => (plan.ok ? [] : plan.reasons);

describe("planReviewCandidatePublication", () => {
  it("builds the catalog component: name brand + model + connector + polarization, catalog specifications", () => {
    const plan = planReviewCandidatePublication(base);
    expect(plan).toMatchObject({
      ok: true,
      component: {
        brand: "TrueRC",
        model: "CORE 5.8GHz 90° 85mm MMCX LHCP",
        slug: "truerc-core-5-8ghz-90deg-85mm-mmcx-lhcp",
        specifications: { frequency_band: "5.5-6.1 GHz", connector_type: "MMCX", polarization: "LHCP", gain_dbi: null, antenna_type: null },
        specificationProvenance: {},
      },
    });
  });

  it("never names a colour or 'Antenna'", () => {
    const plan = planReviewCandidatePublication({ ...base, candidate: { ...base.candidate, identity: { ...base.candidate.identity, model: "Core 85mm Grey Antenna" } } });
    expect(plan.ok && plan.component.model).toBe("Core 85mm MMCX LHCP");
  });

  it("publishes an erratum value with its proof, an unsourced value as unverified", () => {
    const plan = planReviewCandidatePublication(
      withFields([
        field("frequencyRangeMhz", { decidedValue: { minMhz: 5500, maxMhz: 6100 }, humanQuote: "Bandwidth: 5.5Hz-6.1GHz", humanQuoteVerified: false, erratumId: "truerc-bandwidth-5.5hz-6.1ghz" }),
        field("connector", { decidedValue: "mmcx" }),
        field("polarization", { decision: "unsourced", decidedValue: "lhcp", unsourcedJustification: "Notice papier du fabricant" }),
      ]),
    );
    expect(plan.ok && plan.component.specificationProvenance).toEqual({
      frequency_band: { provenance: "erratum", erratumId: "truerc-bandwidth-5.5hz-6.1ghz", proofUrl: expect.stringContaining("studiosport.fr"), proofQuote: "Bande Passante 5.5 à 6.1 GHz" },
      polarization: { provenance: "unsourced", justification: "Notice papier du fabricant" },
    });
  });

  it("blocks on the schema: a required field left unknown", () => {
    expect(reasons(planReviewCandidatePublication(withFields([base.fields[0]!, base.fields[1]!, field("polarization", { decision: "unknown" })])))).toContain(
      "schéma : polarisation inconnue",
    );
  });

  it("blocks a fiche not validated, or a value contradicting its variant key", () => {
    expect(reasons(planReviewCandidatePublication({ ...base, candidate: { ...base.candidate, status: "rejected" } }))).toContain("fiche non validée");
    expect(reasons(planReviewCandidatePublication(withFields([base.fields[0]!, base.fields[1]!, field("polarization", { decidedValue: "rhcp" })])))).toContain(
      "polarisation rhcp ≠ clé de variante lhcp",
    );
  });

  it("blocks duplicates: same slug, or the same antenna already in the catalog", () => {
    expect(reasons(planReviewCandidatePublication({ ...base, takenSlugs: new Set(["truerc-core-5-8ghz-90deg-85mm-mmcx-lhcp"]) }))[0]).toMatch(/^doublon : le slug/);
    const catalog = [{ brand: "TrueRC", model: "Core 85mm MMCX LHCP", connector: "mmcx", polarization: "lhcp" }];
    expect(reasons(planReviewCandidatePublication({ ...base, catalog }))[0]).toMatch(/^doublon : déjà au catalogue/);
    // Same family, other polarization: not a duplicate.
    expect(planReviewCandidatePublication({ ...base, catalog: [{ ...catalog[0]!, polarization: "rhcp" }] }).ok).toBe(true);
  });

  it("blocks without a valid image on a CSP-allowed host", () => {
    expect(reasons(planReviewCandidatePublication({ ...base, imageUrl: null }))).toContain("image : aucune image trouvée");
    expect(reasons(planReviewCandidatePublication({ ...base, imageUrl: "https://newbeedrone.com/a.jpg" }))[0]).toMatch(/hôte non autorisé/);
    expect(reasons(planReviewCandidatePublication({ ...base, imageCheck: { ok: false, reason: "HTTP 404" } }))).toContain("image : HTTP 404");
    expect(reasons(planReviewCandidatePublication({ ...base, imageCheck: null }))).toContain("image : non vérifiée");
  });

  it("slugifies degrees and accents", () => {
    expect(slugify("TrueRC Blaze 5.8 Singularity 90° Long MMCX LHCP")).toBe("truerc-blaze-5-8-singularity-90deg-long-mmcx-lhcp");
    expect(slugify("Antenne Côté 5.8")).toBe("antenne-cote-5-8");
  });
});
