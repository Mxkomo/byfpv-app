import { describe, expect, it } from "vitest";
import { parseSpecQuote } from "../spec-quote-parsing/spec-quote-parsers";
import { applyErratum, ERRATA, findErratum } from "./errata";

describe("ERRATA table", () => {
  it.each(ERRATA.map((erratum) => [erratum.id, erratum] as const))("%s: corrected writing and proof both read as the value", (_id, erratum) => {
    expect(parseSpecQuote(erratum.field as never, erratum.corrected)).toEqual({ kind: "value", value: erratum.value });
    expect(parseSpecQuote(erratum.field as never, erratum.proof.quote)).toEqual({ kind: "value", value: erratum.value });
    expect(parseSpecQuote(erratum.field as never, erratum.exact)).not.toEqual({ kind: "value", value: erratum.value });
  });
});

describe("findErratum", () => {
  const line = "Bandwidth: 5.5Hz-6.1GHz";

  it("applies to the exact TrueRC string, for the band only", () => {
    const erratum = findErratum({ brand: "TrueRC", field: "frequencyRangeMhz", text: line });
    expect(erratum?.id).toBe("truerc-bandwidth-5.5hz-6.1ghz");
    expect(parseSpecQuote("frequencyRangeMhz", applyErratum(line, erratum!))).toEqual({ kind: "value", value: { minMhz: 5500, maxMhz: 6100 } });
    expect(findErratum({ brand: "truerc", field: "frequencyRangeMhz", text: line })).not.toBeNull();
  });

  it("never applies by analogy: other brand, other field, neighbouring strings", () => {
    expect(findErratum({ brand: "Foxeer", field: "frequencyRangeMhz", text: line })).toBeNull();
    expect(findErratum({ brand: undefined, field: "frequencyRangeMhz", text: line })).toBeNull();
    expect(findErratum({ brand: "TrueRC", field: "polarization", text: line })).toBeNull();
    for (const text of ["Bandwidth: 5.5Hz-6.0GHz", "Bandwidth: 5.5 Hz-6.1GHz", "Bandwidth: 5.5hz-6.1ghz", "Bandwidth: 5.4Hz-6.1GHz", "Bandwidth: 5.5Hz - 6.1GHz"]) {
      expect(findErratum({ brand: "TrueRC", field: "frequencyRangeMhz", text })).toBeNull();
    }
  });
});
