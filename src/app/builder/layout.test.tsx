import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BuilderLayoutSurface } from "./builder-layout-surface";

describe("surface visuelle du layout Builder", () => {
  it("englobe le contenu et le tray dans le même fond ByFPV", () => {
    const html = renderToStaticMarkup(
      <BuilderLayoutSurface
        tray={<aside data-testid="comparison-tray">Comparaison</aside>}
      >
        <main data-testid="builder-content">Builder</main>
      </BuilderLayoutSurface>,
    );

    expect(html).toContain(
      'class="byfpv-builder-page min-h-screen overflow-x-clip"',
    );
    expect(html.indexOf('data-testid="builder-content"')).toBeLessThan(
      html.indexOf('data-testid="comparison-tray"'),
    );
    expect(html).not.toContain("position:fixed");
    expect(html).not.toContain("position:sticky");

    const layoutSource = readFileSync(
      new URL("./layout.tsx", import.meta.url),
      "utf8",
    );
    expect(layoutSource).toContain("<BuilderLayoutSurface");
    expect(layoutSource).toContain(
      "tray={<BuilderComparisonTray catalogs={catalogs} />}",
    );
  });
});
