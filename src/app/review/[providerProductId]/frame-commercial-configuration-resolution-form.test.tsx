import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FrameCommercialConfigurationResolutionForm } from "./frame-commercial-configuration-resolution-form";

describe("Frame commercial configuration resolution form", () => {
  it("only renders detected DC and Wide X choices with no canonical mapping", () => {
    const html = renderToStaticMarkup(
      <FrameCommercialConfigurationResolutionForm
        action={vi.fn()}
        providerProductId="provider-1"
        sourceSnapshotId="snapshot-1"
        detectedConfigurations={["dc", "wide-x"]}
        currentResolution={null}
        resolutionFresh={false}
      />,
    );

    expect(html).toContain("Résoudre la configuration commerciale");
    expect(html).toContain('value="dc"');
    expect(html).toContain('value="wide-x"');
    expect(html).toContain("DC n’est pas traduit en deadcat");
    expect(html).toContain("Wide X n’est pas traduit en squashed-x");
    expect(html).toContain("confirmFrameCommercialConfiguration");
    expect(html).not.toContain('checked=""');
  });

  it("shows the current selected configuration and freshness", () => {
    const html = renderToStaticMarkup(
      <FrameCommercialConfigurationResolutionForm
        action={vi.fn()}
        providerProductId="provider-1"
        sourceSnapshotId="snapshot-1"
        detectedConfigurations={["dc", "wide-x"]}
        currentResolution={{
          selectedConfiguration: "wide-x",
          revision: 2,
          sourceSnapshotId: "snapshot-1",
        }}
        resolutionFresh
      />,
    );

    expect(html).toContain("révision 2 — fraîche");
    expect(html).toMatch(/checked="" value="wide-x"/);
  });
});
