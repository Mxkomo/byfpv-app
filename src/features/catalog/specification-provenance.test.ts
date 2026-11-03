import { describe, expect, it } from "vitest";
import { checkVideoTransmitterVideoAntennaCompatibility } from "../compatibility/video-transmitter-video-antenna-compatibility";
import { parseSpecificationProvenance, withUnsourcedAsMissing } from "./specification-provenance";

describe("specification provenance", () => {
  it("keeps only well-formed entries", () => {
    expect(
      parseSpecificationProvenance({
        polarization: { provenance: "unsourced", justification: "Fiche PDF" },
        frequency_band: { provenance: "erratum", erratumId: "x", proofUrl: "https://a", proofQuote: "q" },
        connector_type: { provenance: "made-up" },
        gain_dbi: "unsourced",
      }),
    ).toEqual({
      polarization: { provenance: "unsourced", justification: "Fiche PDF" },
      frequency_band: { provenance: "erratum", erratumId: "x", proofUrl: "https://a", proofQuote: "q" },
    });
    expect(parseSpecificationProvenance(null)).toEqual({});
    expect(parseSpecificationProvenance([1])).toEqual({});
  });

  it("gives an unsourced value to the compatibility engine as missing, an erratum value as usable", () => {
    const vtx = { frequency_band: "5.8 GHz", antenna_connector: "MMCX" } as never;
    const antenna = { frequency_band: "5.5-6.1 GHz", connector_type: "MMCX", polarization: "RHCP" };
    const unsourcedConnector = withUnsourcedAsMissing(antenna, { connector_type: { provenance: "unsourced", justification: null } });
    expect(unsourcedConnector.connector_type).toBeNull();
    expect(checkVideoTransmitterVideoAntennaCompatibility(vtx, unsourcedConnector as never).verdict).toBe("missing-data");

    const erratumBand = withUnsourcedAsMissing(antenna, {
      frequency_band: { provenance: "erratum", erratumId: "truerc", proofUrl: "https://a", proofQuote: "Bande Passante 5.5 à 6.1 GHz" },
    });
    expect(checkVideoTransmitterVideoAntennaCompatibility(vtx, erratumBand as never).verdict).toBe("compatible");
  });
});

describe("provenance revendeur", () => {
  const sources = [
    { url: "https://example.test/a", quote: "40A" },
    { url: "https://example.test/b", quote: "2S-6S" },
  ];

  it("garde les sources et reste une valeur utilisable par le moteur", () => {
    const provenance = parseSpecificationProvenance({
      continuous_current_amps: { provenance: "retailer", sources },
    });
    expect(provenance.continuous_current_amps).toEqual({ provenance: "retailer", sources });
    expect(
      withUnsourcedAsMissing({ continuous_current_amps: 40 }, provenance).continuous_current_amps,
    ).toBe(40);
  });

  it("ignore une entrée revendeur sans source valide", () => {
    expect(
      parseSpecificationProvenance({
        a: { provenance: "retailer", sources: [] },
        b: { provenance: "retailer", sources: [{ url: "x" }] },
      }),
    ).toEqual({});
  });
});

describe("provenance fabricant", () => {
  it("garde les sources du fabricant, valeur prouvée utilisable par le moteur", () => {
    const sources = [{ url: "https://manufacturer.example/product/x/", quote: "XT60 power lead included" }];
    const provenance = parseSpecificationProvenance({
      power_connector_mounting: { provenance: "manufacturer", sources },
      power_connector_type: { provenance: "manufacturer", sources: [] },
    });
    expect(provenance).toEqual({ power_connector_mounting: { provenance: "manufacturer", sources } });
    expect(
      withUnsourcedAsMissing({ power_connector_mounting: "pigtail" }, provenance).power_connector_mounting,
    ).toBe("pigtail");
  });
});
