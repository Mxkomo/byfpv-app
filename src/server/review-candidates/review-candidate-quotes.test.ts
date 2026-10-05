import { describe, expect, it } from "vitest";
import { locateQuote, quoteContext, verifyReviewerQuote } from "./review-candidate-quotes";

const TEXT = "HGLRC SPECTER 2306.5-1900KV\nSpecification\nMotor model: 2306.5\nKV value: 1900KV\nOutput shaft: M5x13.2mm";

describe("locateQuote", () => {
  it("finds an exact quote", () => {
    const at = locateQuote(TEXT, "KV value: 1900KV");
    expect(at && TEXT.slice(at.start, at.end)).toBe("KV value: 1900KV");
  });

  it("tolerates case and whitespace differences", () => {
    const at = locateQuote(TEXT, "kv  value:   1900kv");
    expect(at && TEXT.slice(at.start, at.end)).toBe("KV value: 1900KV");
  });

  it("returns null when the quote is absent", () => {
    expect(locateQuote(TEXT, "1950KV")).toBeNull();
  });
});

describe("quoteContext", () => {
  it("cuts the surrounding text and flags truncation", () => {
    const at = locateQuote(TEXT, "KV value: 1900KV")!;
    const context = quoteContext(TEXT, at.start, at.end, 10);
    expect(context.quote).toBe("KV value: 1900KV");
    expect(context.before).toHaveLength(10);
    expect(context.truncatedBefore).toBe(true);
    expect(context.truncatedAfter).toBe(true);
  });
});

describe("verifyReviewerQuote", () => {
  it("accepts a quote present in the text that re-reads to the value", () => {
    expect(verifyReviewerQuote({ field: "kv", value: 1900, quote: "KV value: 1900KV", documentText: TEXT })).toEqual({ verified: true });
  });

  it("rejects a quote that is not in the text", () => {
    expect(verifyReviewerQuote({ field: "kv", value: 1950, quote: "KV value: 1950KV", documentText: TEXT })).toMatchObject({ reason: "quote-not-found" });
  });

  it("rejects a quote that re-reads to another value", () => {
    expect(verifyReviewerQuote({ field: "kv", value: 1950, quote: "KV value: 1900KV", documentText: TEXT })).toMatchObject({
      reason: "value-differs",
      parsed: 1900,
    });
  });

  it("refuses a quote without a label (one letter, a bare value, a value word only)", () => {
    for (const quote of ["d", "1900", "1900KV", "RHCP"]) {
      expect(verifyReviewerQuote({ field: quote === "RHCP" ? "polarization" : "kv", value: 1900, quote, documentText: `${TEXT}\nRHCP` })).toMatchObject({
        reason: "quote-too-short",
      });
    }
  });

  it("refuses an unreadable quote that does not write the value", () => {
    expect(verifyReviewerQuote({ field: "shaftDiameterMm", value: 4, quote: "Output shaft: M5x13.2mm", documentText: TEXT })).toMatchObject({
      reason: "quote-without-value",
    });
  });

  it("says when the parser cannot read the quote", () => {
    expect(verifyReviewerQuote({ field: "shaftDiameterMm", value: 5, quote: "Output shaft: M5x13.2mm", documentText: TEXT })).toMatchObject({
      reason: "quote-not-read",
    });
  });
});
