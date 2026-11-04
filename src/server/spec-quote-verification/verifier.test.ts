import { describe, expect, it } from "vitest";
import type { VerifiableDocument } from "./verifiable-document";
import { pageMentionedValues, selectParsers, verifyClaim } from "./verifier";

function doc(text: string, variants: string[] = []): VerifiableDocument {
  return {
    kind: variants.length ? "shopify" : "html",
    status: 200,
    title: "",
    text,
    shopify: variants.length ? { variants: variants.map((title) => ({ title })) } : undefined,
  };
}

describe("verifyClaim", () => {
  it("accepts a value recomputed from a quote present in the text", () => {
    expect(
      verifyClaim({
        category: "motor",
        claim: { field: "kv", value: 1750, quote: "T-Motor Velox V3 2207 1750KV Motor" },
        doc: doc("T-Motor Velox V3 2207 1750KV Motor\nKV: 1750"),
        targetVariant: null,
        strict: true,
      }),
    ).toEqual({ accepted: true, value: 1750 });
  });

  it("refuses a board mount outside the plausible sizes (manufacturer typo, Happymodel CrazybeeG473 page)", () => {
    selectParsers("quote");
    const text = "Battery connector: A30\nMounting hole size: 5mm x 25.5mm\nWeight: 3.8g without pigtail and vtx antenna";
    expect(
      verifyClaim({
        category: "aio",
        claim: { field: "mountingPatternMm", value: { widthMm: 5, heightMm: 25.5 }, quote: "Mounting hole size: 5mm x 25.5mm" },
        doc: doc(text),
        targetVariant: null,
        strict: true,
      }),
    ).toMatchObject({ accepted: false, reason: "out-of-bounds" });
    expect(
      verifyClaim({
        category: "aio",
        claim: { field: "batteryConnector", value: "A30", quote: "Battery connector: A30" },
        doc: doc(text),
        targetVariant: null,
        strict: true,
      }),
    ).toEqual({ accepted: true, value: "A30" });
    selectParsers("legacy");
  });

  it("rejects a quote that is not in the downloaded text", () => {
    expect(
      verifyClaim({
        category: "motor",
        claim: { field: "kv", value: 1950, quote: "1950KV" },
        doc: doc("Motor 1750KV"),
        targetVariant: null,
        strict: true,
      }),
    ).toMatchObject({ accepted: false, reason: "quote-not-found" });
  });

  it("rejects a value the quote does not recompute to (2207 is not a KV)", () => {
    expect(
      verifyClaim({
        category: "motor",
        claim: { field: "kv", value: 2207, quote: "Stator: 2207" },
        doc: doc("Stator: 2207"),
        targetVariant: null,
        strict: false,
      }),
    ).toMatchObject({ accepted: false, reason: "recompute-failed" });
  });

  it("never proves a single variant from a range listing", () => {
    expect(
      verifyClaim({
        category: "video-antenna",
        claim: { field: "connector", value: "mmcx", quote: "Input connector type:RPSMA/SMA/UFL/MMCX" },
        doc: doc("Input connector type:RPSMA/SMA/UFL/MMCX"),
        targetVariant: null,
        strict: true,
      }),
    ).toMatchObject({ accepted: false, reason: "recompute-failed" });
  });

  it("strict mode: pins a variant-axis value to the Shopify target variant", () => {
    const page = doc("Cherry2 Antenna\nOption MODEL: SMA | MMCX", ["SMA / RHCP(PC)", "MMCX / RHCP(PC)"]);
    const claim = { field: "connector", value: "mmcx", quote: "MMCX" };

    expect(
      verifyClaim({ category: "video-antenna", claim, doc: page, targetVariant: "MMCX / RHCP(PC)", strict: true }),
    ).toEqual({ accepted: true, value: "mmcx" });
    expect(
      verifyClaim({ category: "video-antenna", claim, doc: page, targetVariant: "SMA / RHCP(PC)", strict: true }),
    ).toMatchObject({ accepted: false, reason: "variant-mismatch" });
    expect(
      verifyClaim({ category: "video-antenna", claim, doc: page, targetVariant: null, strict: true }),
    ).toMatchObject({ accepted: false, reason: "variant-unresolved" });
  });

  it("strict mode: rejects a variant-axis value when the page mentions several", () => {
    const page = doc("XING2 2207\nKV: 1855KV / 2755KV\n1855KV");

    expect(pageMentionedValues("motor", "kv", page.text)).toEqual([1855, 2755]);
    expect(
      verifyClaim({
        category: "motor",
        claim: { field: "kv", value: 1855, quote: "1855KV" },
        doc: page,
        targetVariant: null,
        strict: true,
      }),
    ).toMatchObject({ accepted: false, reason: "variant-axis-ambiguous" });
  });
});
