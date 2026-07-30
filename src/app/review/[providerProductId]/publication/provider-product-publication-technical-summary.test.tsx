import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ProviderProductPublicationTechnicalSummary,
} from "./provider-product-publication-technical-summary";

const fields = [
  { name: "weight", label: "Poids", inputType: "number", unit: "g" },
  { name: "missing", label: "Absent", inputType: "number", unit: "mm" },
  { name: "enabled", label: "Activé" },
  { name: "disabled", label: "Désactivé" },
  { name: "patterns", label: "Montages" },
] as const;

function render() {
  return renderToStaticMarkup(
    <ProviderProductPublicationTechnicalSummary
      fields={fields}
      values={{
        weight: 31.5,
        missing: null,
        enabled: true,
        disabled: false,
        patterns: ["16x16", "19x16"],
      }}
      structuredSourceRevision={3}
    />,
  );
}

describe("ProviderProductPublicationTechnicalSummary", () => {
  it("renders numbers with units, booleans, arrays and missing values semantically", () => {
    const html = render();

    expect(html).toContain("31.5 g");
    expect(html).toContain("16x16, 19x16");
    expect(html).toContain(">Oui<");
    expect(html).toContain(">Non<");
    expect(html).toContain(">Non renseigné<");
    expect(html).not.toContain("Non renseigné mm");
    expect(html).toContain("Révision 3");
  });

  it("keeps compatibility fields hidden and read-only", () => {
    const html = render();

    expect(html.match(/aria-hidden="true"/g)).toHaveLength(6);
    expect(html.match(/readOnly=""/g)).toHaveLength(6);
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain("<select");
  });
});
