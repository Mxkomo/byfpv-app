import { describe, expect, it } from "vitest";
import { decideReviewField } from "./review-candidate-decisions";
import { getReviewFieldDefinition } from "./review-candidate-fields";
import type { ReviewCandidateDocument, ReviewCandidateField } from "./review-candidate-types";

const kv = getReviewFieldDefinition("motor", "kv")!;
const shaft = getReviewFieldDefinition("motor", "shaftDiameterMm")!;

const document: ReviewCandidateDocument = {
  id: "doc-1",
  sourceKey: "N20",
  url: "https://www.hglrc.com/products/specter-2306-5-1900kv",
  domain: "www.hglrc.com",
  role: "manufacturer",
  httpStatus: 200,
  text: "HGLRC SPECTER 2306.5-1900KV\nKV value: 1900KV\nOutput shaft: M5x13.2mm",
  textSha256: "x",
  fetchedAt: new Date("2026-10-04T00:00:00Z"),
  variantTitles: null,
};

const MOTOR = { category: "motor" as const, identity: { brand: "HGLRC", model: "Specter 2306.5" } };

function field(overrides: Partial<ReviewCandidateField>): ReviewCandidateField {
  return {
    id: "f-1",
    field: "kv",
    position: 0,
    compatibility: false,
    consolidatedStatus: "proved-manufacturer",
    consolidatedValue: 1900,
    claims: [],
    decision: null,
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

describe("decideReviewField", () => {
  it("accepts a proved value", () => {
    const result = decideReviewField({ candidate: MOTOR, definition: kv, field: field({}), documents: [document], action: { action: "accept" } });
    expect(result).toMatchObject({ ok: true, write: { decision: "accepted", decidedValue: 1900 } });
  });

  it("refuses to accept when nothing is proved", () => {
    const result = decideReviewField({ candidate: MOTOR,
      definition: kv,
      field: field({ consolidatedStatus: "missing", consolidatedValue: null }),
      documents: [document],
      action: { action: "accept" },
    });
    expect(result).toEqual({ ok: false, error: "nothing-proved" });
  });

  it("takes a rejected candidate only after explicit confirmation, as human-confirmed", () => {
    const rejected = field({
      field: "shaftDiameterMm",
      consolidatedStatus: "rejected-candidate",
      consolidatedValue: null,
      claims: [
        { documentId: "doc-1", value: 5, quote: "Output shaft: M5x13.2mm", quoteStart: 46, quoteEnd: 69, verdict: "rejected", reason: "recompute-failed" },
      ],
    });
    expect(
      decideReviewField({ candidate: MOTOR, definition: shaft, field: rejected, documents: [document], action: { action: "accept-candidate", claimIndex: 0, confirmed: false } }),
    ).toEqual({ ok: false, error: "confirmation-required" });
    expect(
      decideReviewField({ candidate: MOTOR, definition: shaft, field: rejected, documents: [document], action: { action: "accept-candidate", claimIndex: 0, confirmed: true } }),
    ).toMatchObject({ ok: true, write: { decision: "accepted", decidedValue: 5, humanQuoteVerified: false } });
  });

  it("verifies a correction against the source text", () => {
    const missing = field({ consolidatedStatus: "missing", consolidatedValue: null });
    expect(
      decideReviewField({ candidate: MOTOR,
        definition: kv,
        field: missing,
        documents: [document],
        action: { action: "correct", rawValue: "1900", quote: "KV value: 1900KV", documentId: "doc-1", confirmed: false },
      }),
    ).toMatchObject({ ok: true, write: { decision: "corrected", decidedValue: 1900, humanQuoteVerified: true } });

    expect(
      decideReviewField({ candidate: MOTOR,
        definition: kv,
        field: missing,
        documents: [document],
        action: { action: "correct", rawValue: "1950", quote: "KV value: 1900KV", documentId: "doc-1", confirmed: false },
      }),
    ).toEqual({ ok: false, error: "value-differs", detail: "1900" });
  });

  it("never stores a correction whose quote is not in the source, even confirmed", () => {
    const candidate = field({ field: "shaftDiameterMm", consolidatedStatus: "rejected-candidate", consolidatedValue: null });
    for (const confirmed of [false, true]) {
      expect(
        decideReviewField({ candidate: MOTOR,
          definition: shaft,
          field: candidate,
          documents: [document],
          action: { action: "correct", rawValue: "5", quote: "Shaft diameter: 5mm", documentId: "doc-1", confirmed },
        }),
      ).toEqual({ ok: false, error: "quote-not-found" });
    }
  });

  it("refuses a quote that reads another value, even confirmed", () => {
    expect(
      decideReviewField({ candidate: MOTOR,
        definition: kv,
        field: field({ consolidatedStatus: "missing", consolidatedValue: null }),
        documents: [document],
        action: { action: "correct", rawValue: "1950", quote: "KV value: 1900KV", documentId: "doc-1", confirmed: true },
      }),
    ).toEqual({ ok: false, error: "value-differs", detail: "1900" });
  });

  it("takes a quote present in the source but unreadable by the parser only after confirmation, as human-confirmed", () => {
    const candidate = field({ field: "shaftDiameterMm", consolidatedStatus: "rejected-candidate", consolidatedValue: null });
    const action = { action: "correct" as const, rawValue: "5", quote: "Output shaft: M5x13.2mm", documentId: "doc-1" };
    expect(
      decideReviewField({ candidate: MOTOR, definition: shaft, field: candidate, documents: [document], action: { ...action, confirmed: false } }),
    ).toMatchObject({ ok: false, error: "quote-not-read" });
    expect(
      decideReviewField({ candidate: MOTOR, definition: shaft, field: candidate, documents: [document], action: { ...action, confirmed: true } }),
    ).toMatchObject({ ok: true, write: { decidedValue: 5, humanQuote: "Output shaft: M5x13.2mm", humanQuoteDocumentId: "doc-1", humanQuoteVerified: false } });
  });

  it("offers no correction on a missing field unless a source line states the field, and never on confirmation alone", () => {
    const missing = field({ field: "shaftDiameterMm", consolidatedStatus: "missing", consolidatedValue: null });
    // "Output shaft: M5x13.2mm" is in the text but the parser does not read it.
    expect(
      decideReviewField({
        candidate: MOTOR,
        definition: shaft,
        field: missing,
        documents: [document],
        action: { action: "correct", rawValue: "5", quote: "Output shaft: M5x13.2mm", documentId: "doc-1", confirmed: true },
      }),
    ).toEqual({ ok: false, error: "no-source-statement" });

    const readable: ReviewCandidateDocument = { ...document, text: `${document.text}\nShaft diameter: 5mm` };
    expect(
      decideReviewField({
        candidate: MOTOR,
        definition: shaft,
        field: missing,
        documents: [readable],
        action: { action: "correct", rawValue: "5", quote: "Shaft diameter: 5mm", documentId: "doc-1", confirmed: false },
      }),
    ).toMatchObject({ ok: true, write: { decision: "corrected", decidedValue: 5, humanQuoteVerified: true } });
    expect(
      decideReviewField({
        candidate: MOTOR,
        definition: shaft,
        field: missing,
        documents: [readable],
        action: { action: "correct", rawValue: "5", quote: "Output shaft: M5x13.2mm", documentId: "doc-1", confirmed: true },
      }),
    ).toMatchObject({ ok: false, error: "quote-not-read" });
  });

  it("rejects an unreadable value or an unknown document", () => {
    const missing = field({ consolidatedStatus: "missing", consolidatedValue: null });
    expect(
      decideReviewField({ candidate: MOTOR, definition: kv, field: missing, documents: [document], action: { action: "correct", rawValue: "abc", quote: "x", documentId: "doc-1", confirmed: true } }),
    ).toEqual({ ok: false, error: "invalid-value" });
    expect(
      decideReviewField({ candidate: MOTOR, definition: kv, field: missing, documents: [document], action: { action: "correct", rawValue: "1900", quote: "x", documentId: "nope", confirmed: true } }),
    ).toEqual({ ok: false, error: "unknown-document" });
  });

  it("records unknown and not-applicable without a value", () => {
    expect(decideReviewField({ candidate: MOTOR, definition: kv, field: field({}), documents: [document], action: { action: "unknown" } })).toMatchObject({
      ok: true,
      write: { decision: "unknown", decidedValue: null },
    });
  });

  describe("pipeline guards on what the reviewer asserts (antenna pilot)", () => {
    const polarization = getReviewFieldDefinition("video-antenna", "polarization")!;
    const momoda: ReviewCandidateDocument = {
      ...document,
      id: "doc-h23",
      url: "https://newbeedrone.com/products/geprc-momoda2-4-9g-antenna",
      text: "GEPRC Momoda2 4.9G antenna\nCenter Frequency：5.1GHz\nBandwidth：4.9GHz~5.3GHz\nPolarization：LHCP/RHCP\nGain：3dbi\nConnector: SMA",
    };
    const antenna = { category: "video-antenna" as const, identity: { brand: "GEPRC", model: "Momoda2" } };
    const missing = field({ field: "polarization", consolidatedStatus: "missing", consolidatedValue: null });

    it("refuses a value cut out of a line that lists several, even confirmed", () => {
      for (const quote of ["Polarization：LHCP/RHCP", "LHCP/RHCP"]) {
        expect(
          decideReviewField({
            candidate: antenna,
            definition: polarization,
            field: missing,
            documents: [momoda],
            action: { action: "correct", rawValue: "rhcp", quote, documentId: "doc-h23", confirmed: true },
          }),
        ).toMatchObject({ ok: false });
      }
    });

    it("refuses to retain a candidate whose quote line lists several values", () => {
      const cherry: ReviewCandidateDocument = {
        ...document,
        id: "doc-n07",
        url: "https://rushfpv.net/products/cherry-antenna-ufl-lhcp-rhcp-pair",
        text: "Cherry Antenna UFL (LHCP/RHCP PC)\nOption Polarization: LHCP | RHCP",
      };
      const rejected = field({
        field: "polarization",
        consolidatedStatus: "rejected-candidate",
        consolidatedValue: null,
        claims: [{ documentId: "doc-n07", value: "rhcp", quote: "Option Polarization: LHCP | RHCP", quoteStart: null, quoteEnd: null, verdict: "rejected", reason: "quote-ambiguous" }],
      });
      expect(
        decideReviewField({
          candidate: { category: "video-antenna", identity: { brand: "RushFPV", model: "Cherry Antenna UFL" } },
          definition: polarization,
          field: rejected,
          documents: [cherry],
          action: { action: "accept-candidate", claimIndex: 0, confirmed: true },
        }),
      ).toMatchObject({ ok: false, error: "quote-line-ambiguous" });
    });

    it("runs the attribution guards on a correction (box contents are another object)", () => {
      const connector = getReviewFieldDefinition("video-antenna", "connector")!;
      const page: ReviewCandidateDocument = {
        ...momoda,
        text: "GEPRC Momoda2 4.9G antenna\nGeneric product description line that makes the page long enough.\nPackage included:\n1 x MMCX pigtail adapter",
      };
      expect(
        decideReviewField({
          candidate: antenna,
          definition: connector,
          field: field({ field: "connector", consolidatedStatus: "missing", consolidatedValue: null }),
          documents: [page],
          action: { action: "correct", rawValue: "mmcx", quote: "1 x MMCX pigtail adapter", documentId: "doc-h23", confirmed: false },
        }),
      ).toMatchObject({ ok: false, error: "guard-rejected" });
    });
  });

  describe("field vocabulary and frequency range (antenna pilot: the centre frequency 5100 retained as a band)", () => {
    const frequency = getReviewFieldDefinition("video-antenna", "frequencyRangeMhz")!;
    const antenna = { category: "video-antenna" as const, identity: { brand: "GEPRC", model: "Momoda2" } };
    const momoda: ReviewCandidateDocument = {
      ...document,
      id: "doc-h23",
      url: "https://newbeedrone.com/products/geprc-momoda2-4-9g-antenna",
      text: "GEPRC Momoda2 4.9G antenna\nCenter Frequency：5.1GHz\nBandwidth：4.9GHz~5.3GHz\nConnector: SMA",
    };
    const missing = field({ field: "frequencyRangeMhz", consolidatedStatus: "missing", consolidatedValue: null });

    it("refuses to retain an out-of-vocabulary candidate (a bare number is not a range), even confirmed", () => {
      const rejected = field({
        field: "frequencyRangeMhz",
        consolidatedStatus: "rejected-candidate",
        consolidatedValue: null,
        claims: [{ documentId: "doc-h23", value: 5100, quote: "Center Frequency：5.1GHz", quoteStart: null, quoteEnd: null, verdict: "rejected", reason: "recompute-mismatch" }],
      });
      expect(
        decideReviewField({ candidate: antenna, definition: frequency, field: rejected, documents: [momoda], action: { action: "accept-candidate", claimIndex: 0, confirmed: true } }),
      ).toMatchObject({ ok: false, error: "out-of-vocabulary" });
    });

    it("refuses a range outside the field bounds", () => {
      expect(
        decideReviewField({
          candidate: antenna,
          definition: frequency,
          field: missing,
          documents: [momoda],
          action: { action: "correct", rawValue: "100-20000", quote: "Bandwidth：4.9GHz~5.3GHz", documentId: "doc-h23", confirmed: false },
        }),
      ).toMatchObject({ ok: false, error: "out-of-vocabulary" });
    });

    it("never takes the centre frequency as the band", () => {
      expect(
        decideReviewField({
          candidate: antenna,
          definition: frequency,
          field: missing,
          documents: [momoda],
          action: { action: "correct", rawValue: "5100", quote: "Center Frequency：5.1GHz", documentId: "doc-h23", confirmed: true },
        }),
      ).toMatchObject({ ok: false });
    });

    it("takes the stated bandwidth of a 4.9 GHz antenna as its range", () => {
      expect(
        decideReviewField({
          candidate: antenna,
          definition: frequency,
          field: missing,
          documents: [momoda],
          action: { action: "correct", rawValue: "4900-5300", quote: "Bandwidth：4.9GHz~5.3GHz", documentId: "doc-h23", confirmed: false },
        }),
      ).toMatchObject({ ok: true, write: { decidedValue: { minMhz: 4900, maxMhz: 5300 }, humanQuoteVerified: true } });
    });
  });

  describe("target variant decision (Cherry: rhcp quoted only by the option list)", () => {
    const polarization = getReviewFieldDefinition("video-antenna", "polarization")!;
    const cherry: ReviewCandidateDocument = {
      ...document,
      id: "doc-n07",
      url: "https://rushfpv.net/products/cherry-antenna-ufl-lhcp-rhcp-pair",
      text: "Cherry Antenna UFL (LHCP/RHCP PC)\nOption Polarization: LHCP | RHCP\nOption Length: Standard | Extended",
      variantTitles: ["LHCP / Standard", "LHCP / Extended", "RHCP / Standard", "RHCP / Extended"],
    };
    const target = { category: "video-antenna" as const, identity: { brand: "RushFPV", model: "Cherry Antenna UFL", variant: { connector: "u.fl", polarization: "rhcp" } } };
    const undecided = field({ field: "polarization", consolidatedStatus: "rejected-candidate", consolidatedValue: null });
    const decide = (candidate: typeof target | { category: "video-antenna"; identity: Record<string, unknown> }, documents: ReviewCandidateDocument[], definition = polarization) =>
      decideReviewField({ candidate, definition, field: undecided, documents, action: { action: "accept-variant" } });

    it("retains the value the structured variant titles give the target's variant", () => {
      expect(decide(target, [cherry])).toMatchObject({
        ok: true,
        write: { decision: "accepted", decidedValue: "rhcp", humanQuoteDocumentId: "doc-n07", humanQuoteVerified: true },
      });
    });

    it("refuses without structured variants (text option lines are not enough)", () => {
      expect(decide(target, [{ ...cherry, variantTitles: null }])).toEqual({ ok: false, error: "no-target-variant" });
      expect(decide(target, [{ ...cherry, variantTitles: ["Default Title"] }])).toEqual({ ok: false, error: "no-target-variant" });
    });

    it("refuses when the fiche has no variant key, or the variants disagree with it", () => {
      expect(decide({ category: "video-antenna", identity: { brand: "GEPRC", model: "Momoda2" } }, [cherry])).toEqual({ ok: false, error: "no-target-variant" });
      expect(decide(target, [{ ...cherry, variantTitles: ["LHCP / Standard", "LHCP / Extended"] }])).toEqual({ ok: false, error: "no-target-variant" });
    });

    it("only applies to a variant axis", () => {
      expect(decide(target, [cherry], getReviewFieldDefinition("video-antenna", "frequencyRangeMhz")!)).toEqual({ ok: false, error: "no-target-variant" });
    });
  });

  describe("band width written next to its range (BETAFPV Pagoda 2, real lot)", () => {
    const frequency = getReviewFieldDefinition("video-antenna", "frequencyRangeMhz")!;
    const pagoda = { category: "video-antenna" as const, identity: { brand: "BETAFPV", model: "Pagoda 2 5.8G FPV Antenna (2PCS)", variant: { connector: "sma" } } };
    const page = (line: string): ReviewCandidateDocument => ({
      ...document,
      id: "doc-l034",
      url: "https://betafpv.com/products/pagoda-2-5-8g-fpv-antenna-2pcs",
      text: `Pagoda 2 5.8G FPV Antenna (2PCS)\nGain: 2.2 dBi\n${line}\nPolarization: RHCP`,
    });
    const candidate = (line: string) =>
      field({
        field: "frequencyRangeMhz",
        consolidatedStatus: "rejected-candidate",
        consolidatedValue: null,
        claims: [{ documentId: "doc-l034", value: { minMhz: 5550, maxMhz: 6050 }, quote: line, quoteStart: null, quoteEnd: null, verdict: "rejected", reason: "quote-ambiguous" }],
      });

    it("retains the range when the width equals max − min", () => {
      const line = "Bandwidth: 500 MHz (5.55 – 6.05 GHz)";
      expect(
        decideReviewField({ candidate: pagoda, definition: frequency, field: candidate(line), documents: [page(line)], action: { action: "accept-candidate", claimIndex: 0, confirmed: true } }),
      ).toMatchObject({ ok: true, write: { decidedValue: { minMhz: 5550, maxMhz: 6050 } } });
    });

    it("still refuses a line whose width contradicts the range, even confirmed", () => {
      const line = "Bandwidth: 400 MHz (5.55 – 6.05 GHz)";
      expect(
        decideReviewField({ candidate: pagoda, definition: frequency, field: candidate(line), documents: [page(line)], action: { action: "accept-candidate", claimIndex: 0, confirmed: true } }),
      ).toMatchObject({ ok: false, error: "quote-line-ambiguous" });
    });
  });

  describe("target variant from the product title (listing sold in one polarization)", () => {
    const polarization = getReviewFieldDefinition("video-antenna", "polarization")!;
    const blaze = (title: string, variantTitles: string[] | null): ReviewCandidateDocument => ({
      ...document,
      id: "doc-l018",
      url: "https://newbeedrone.com/products/truerc-blaze-5-8-singularity-mmcx-90-deg-antenna-lhcp",
      text: `${title}\nWith its Left-Hand Circular Polarization (LHCP) , the Blaze antenna minimizes interference\nPolarization: RHCP or LHCP`,
      variantTitles,
    });
    const target = { category: "video-antenna" as const, identity: { brand: "TrueRC", model: "Blaze 5.8 Singularity MMCX 90 Deg. Antenna LHCP", variant: { connector: "mmcx", polarization: "lhcp" } } };
    const undecided = field({ field: "polarization", consolidatedStatus: "rejected-candidate", consolidatedValue: null });
    const decide = (documents: ReviewCandidateDocument[], candidate: { category: "video-antenna"; identity: Record<string, unknown> } = target) =>
      decideReviewField({ candidate, definition: polarization, field: undecided, documents, action: { action: "accept-variant" } });

    it("retains the polarization the product title states when no variant title carries one", () => {
      expect(decide([blaze("TrueRC Blaze 5.8 Singularity MMCX 90 Deg. Antenna LHCP", ["White", "Green", "Blue", "Red"])])).toMatchObject({
        ok: true,
        write: { decidedValue: "lhcp", humanQuote: "Titre du produit Shopify : TrueRC Blaze 5.8 Singularity MMCX 90 Deg. Antenna LHCP" },
      });
      expect(decide([blaze("CHERRY ANTENNA RPSMA (LHCP PC)", ["Default Title"])])).toMatchObject({ ok: true, write: { decidedValue: "lhcp" } });
    });

    it("refuses a title stating both polarizations, or none", () => {
      expect(decide([blaze("Cherry Antenna UFL (LHCP/RHCP PC)", ["Default Title"])])).toEqual({ ok: false, error: "no-target-variant" });
      expect(decide([blaze("GEPRC Momoda2 4.9G Antenna", ["Default Title"])])).toEqual({ ok: false, error: "no-target-variant" });
    });

    it("refuses a title contradicting the fiche's key, and never reads an HTML page's first line", () => {
      expect(decide([blaze("TrueRC Blaze 5.8 Singularity MMCX 90 Deg. Antenna RHCP", ["White", "Green"])])).toEqual({ ok: false, error: "no-target-variant" });
      expect(decide([blaze("TrueRC Blaze 5.8 Singularity MMCX 90 Deg. Antenna LHCP", null)])).toEqual({ ok: false, error: "no-target-variant" });
    });

    it("lets variant titles that carry the field win over the product title", () => {
      expect(decide([blaze("Antenna LHCP", ["RHCP / Standard", "RHCP / Extended"])])).toEqual({ ok: false, error: "no-target-variant" });
    });

    it("needs the fiche's key to name the field", () => {
      expect(
        decide([blaze("TrueRC Blaze 5.8 Singularity MMCX 90 Deg. Antenna LHCP", ["White"])], {
          category: "video-antenna",
          identity: { brand: "TrueRC", model: "Blaze", variant: { connector: "mmcx" } },
        }),
      ).toEqual({ ok: false, error: "no-target-variant" });
    });
  });

  describe("value without a source (last resort, kept apart)", () => {
    const frequency = getReviewFieldDefinition("video-antenna", "frequencyRangeMhz")!;
    const antenna = { category: "video-antenna" as const, identity: { brand: "TrueRC", model: "D-POLE-MMCX 5G" } };
    const missing = field({ field: "frequencyRangeMhz", consolidatedStatus: "missing", consolidatedValue: null });
    const decide = (overrides: Partial<ReviewCandidateField>, rawValue: string, justification: string) =>
      decideReviewField({
        candidate: antenna,
        definition: frequency,
        field: { ...missing, ...overrides },
        documents: [document],
        action: { action: "unsourced", rawValue, justification },
      });

    it("stores a justified value on a missing field as 'unsourced', never as proved or corrected", () => {
      expect(decide({}, "5000-6000", "Fiche technique PDF du fabricant, page 2 (non téléchargeable)")).toMatchObject({
        ok: true,
        write: {
          decision: "unsourced",
          decidedValue: { minMhz: 5000, maxMhz: 6000 },
          humanQuote: null,
          humanQuoteVerified: null,
          unsourcedJustification: "Fiche technique PDF du fabricant, page 2 (non téléchargeable)",
          eventPayload: { action: "unsourced", provenance: "unsourced" },
        },
      });
    });

    it("requires a justification of at least 10 characters", () => {
      expect(decide({}, "5800", "  vu  ")).toEqual({ ok: false, error: "justification-required" });
    });

    it("keeps the field vocabulary", () => {
      expect(decide({}, "100-20000", "Valeur relevée sur l'emballage du produit")).toMatchObject({ ok: false, error: "out-of-vocabulary" });
    });

    it("is refused on a field that has a proved value or a candidate", () => {
      for (const consolidatedStatus of ["proved-1", "rejected-candidate"] as const) {
        expect(decide({ consolidatedStatus }, "5800", "Valeur relevée sur l'emballage du produit")).toEqual({ ok: false, error: "unsourced-not-missing" });
      }
    });
  });

  describe("documented erratum (TrueRC 'Bandwidth: 5.5Hz-6.1GHz')", () => {
    const frequency = getReviewFieldDefinition("video-antenna", "frequencyRangeMhz")!;
    const page = (line: string, brand = "TrueRC"): ReviewCandidateDocument => ({
      ...document,
      id: "doc-l021",
      url: `https://pyrodrone.com/products/${brand.toLowerCase()}-core-5-8ghz-90-mmcx-125mm-fpv-antenna-lhcp`,
      text: `${brand} CORE 5.8GHz 90°-MMCX 125mm FPV Antenna - LHCP\nGain: 1.9dBic\n${line}\nConnector: MMCX`,
    });
    const fiche = (brand = "TrueRC") => ({ category: "video-antenna" as const, identity: { brand, model: "CORE 5.8GHz 90° 125mm", variant: { connector: "mmcx", polarization: "lhcp" } } });
    const candidate = (line: string) =>
      field({
        field: "frequencyRangeMhz",
        consolidatedStatus: "rejected-candidate",
        consolidatedValue: null,
        claims: [{ documentId: "doc-l021", value: { minMhz: 5500, maxMhz: 6100 }, quote: line, quoteStart: null, quoteEnd: null, verdict: "rejected", reason: "recompute-mismatch" }],
      });
    const retain = (line: string, brand = "TrueRC") =>
      decideReviewField({ candidate: fiche(brand), definition: frequency, field: candidate(line), documents: [page(line, brand)], action: { action: "accept-candidate", claimIndex: 0, confirmed: true } });

    it("retains the TrueRC range through the erratum, with its id and proof", () => {
      expect(retain("Bandwidth: 5.5Hz-6.1GHz")).toMatchObject({
        ok: true,
        write: {
          decision: "accepted",
          decidedValue: { minMhz: 5500, maxMhz: 6100 },
          erratumId: "truerc-bandwidth-5.5hz-6.1ghz",
          eventPayload: { provenance: "erratum", erratum: { id: "truerc-bandwidth-5.5hz-6.1ghz", proof: { quote: "Bande Passante 5.5 à 6.1 GHz" } } },
        },
      });
    });

    it("refuses the same string on another brand, and neighbouring strings on TrueRC", () => {
      expect(retain("Bandwidth: 5.5Hz-6.1GHz", "Foxeer")).toMatchObject({ ok: false, error: "quote-line-differs" });
      for (const line of ["Bandwidth: 5.5Hz-6.0GHz", "Bandwidth: 5.5 Hz-6.1GHz", "Bandwidth: 5.5hz-6.1ghz"]) {
        expect(retain(line)).toMatchObject({ ok: false });
      }
    });

    it("corrects from the TrueRC line through the erratum, verified", () => {
      expect(
        decideReviewField({
          candidate: fiche(),
          definition: frequency,
          field: candidate("Bandwidth: 5.5Hz-6.1GHz"),
          documents: [page("Bandwidth: 5.5Hz-6.1GHz")],
          action: { action: "correct", rawValue: "5500-6100", quote: "Bandwidth: 5.5Hz-6.1GHz", documentId: "doc-l021", confirmed: false },
        }),
      ).toMatchObject({ ok: true, write: { decision: "corrected", humanQuoteVerified: true, erratumId: "truerc-bandwidth-5.5hz-6.1ghz" } });
    });
  });
});

