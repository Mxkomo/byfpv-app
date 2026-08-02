import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProviderProductFrameStructuredSpecSourceForm } from "./provider-product-frame-structured-spec-source-form";

describe("ProviderProductFrameStructuredSpecSourceForm", () => {
  it("shows evidence, safe prefills, missing fields and explicit confirmation", () => {
    const html = renderToStaticMarkup(
      <ProviderProductFrameStructuredSpecSourceForm
        action={async () => ({
          ok: true,
          extractionId: "structured-frame-1",
          extractorVersion: "spec-rules-v3",
          changed: true,
        })}
        providerProductId="provider-frame-1"
        initialDraft={{ wheelbase_mm: 225, max_prop_size_inches: 5 }}
        automaticExtraction={{
          wheelbaseMm: {
            value: 225,
            confidence: "high",
            evidence: "empattement 225 mm",
          },
          supportedPropSizeIn: {
            value: 5,
            confidence: "high",
            evidence: "Mark4 5 pouces",
          },
        }}
        sourceSnapshotId="snapshot-frame-1"
        automaticExtractionId="automatic-frame-1"
        structuredSourceRevision={null}
        variantAmbiguities={[]}
      />,
    );

    expect(html).toContain('value="225"');
    expect(html).toContain('value="5"');
    expect(html).toContain("empattement 225 mm");
    expect(html.match(/Aucune preuve automatique/g)).toHaveLength(5);
    expect(html).toContain("Je confirme que les sept spécifications");
    expect(html).toContain('name="confirmSpecifications"');
    expect(html).toContain("--byfpv-surface");
  });

  it("renders and blocks a technical ambiguity", () => {
    const html = renderToStaticMarkup(
      <ProviderProductFrameStructuredSpecSourceForm
        action={async () => ({ ok: false, code: "invalid-input", message: "", issues: [] })}
        providerProductId="provider-frame-1"
        initialDraft={null}
        automaticExtraction={null}
        sourceSnapshotId="snapshot-frame-1"
        automaticExtractionId="automatic-frame-1"
        structuredSourceRevision={null}
        variantAmbiguities={["multiple-frame-formats"]}
      />,
    );

    expect(html).toContain("Variante technique ambiguë");
    expect(html).toContain("disabled");
  });

  it("names commercial configurations without mapping them to canonical formats", () => {
    const html = renderToStaticMarkup(
      <ProviderProductFrameStructuredSpecSourceForm
        action={async () => ({ ok: false, code: "invalid-input", message: "", issues: [] })}
        providerProductId="provider-frame-1"
        initialDraft={null}
        automaticExtraction={null}
        sourceSnapshotId="snapshot-frame-1"
        automaticExtractionId="automatic-frame-1"
        structuredSourceRevision={null}
        variantAmbiguities={["multiple-commercial-frame-configurations"]}
        detectedCommercialConfigurations={["dc", "wide-x"]}
      />,
    );

    expect(html).toContain("configurations commerciales de châssis");
    expect(html).toContain("DC, Wide X");
    expect(html).toContain("Aucune correspondance avec un format canonique");
    expect(html).toContain("disabled");
  });
});
