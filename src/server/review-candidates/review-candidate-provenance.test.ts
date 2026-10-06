import { describe, expect, it } from "vitest";
import { compatibilityValue, reviewValueProvenance } from "./review-candidate-provenance";

const base = { decidedValue: "mmcx", humanQuote: null, humanQuoteVerified: null };

describe("reviewValueProvenance / compatibilityValue", () => {
  it("keeps an unsourced value apart and gives it to the compatibility engine as missing", () => {
    const field = { ...base, decision: "unsourced" as const };
    expect(reviewValueProvenance(field)).toBe("unsourced");
    expect(compatibilityValue(field)).toBeNull();
  });

  it("tells proved from human-confirmed values, both usable", () => {
    expect(reviewValueProvenance({ ...base, decision: "accepted" })).toBe("proved");
    expect(reviewValueProvenance({ ...base, decision: "accepted", humanQuote: "Option Size: SMA 80mm", humanQuoteVerified: false })).toBe("confirmed");
    expect(reviewValueProvenance({ ...base, decision: "accepted", humanQuote: "Variante Shopify : RHCP / Standard", humanQuoteVerified: true })).toBe("proved");
    expect(reviewValueProvenance({ ...base, decision: "corrected", humanQuote: "Connector: MMCX", humanQuoteVerified: true })).toBe("proved");
    expect(compatibilityValue({ ...base, decision: "accepted" })).toBe("mmcx");
  });

  it("has no value for unknown / not applicable / undecided", () => {
    for (const decision of ["unknown", "not-applicable", null] as const) {
      expect(compatibilityValue({ ...base, decision })).toBeNull();
    }
  });
});
