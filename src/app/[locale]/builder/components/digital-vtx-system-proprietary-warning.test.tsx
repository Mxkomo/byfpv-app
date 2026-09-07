import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sourcePath =
  "src/app/[locale]/builder/components/digital-vtx-system-proprietary-warning.tsx";

describe("DigitalVtxSystemProprietaryWarning", () => {
  it("est un encart visible (role alert, pas un texte discret)", () => {
    const source = readFileSync(sourcePath, "utf8");

    expect(source).toContain('role="alert"');
    expect(source).toContain("border-[var(--byfpv-danger)]");
  });

  it("génère le message dynamiquement depuis system_brand plutôt qu'en dur", () => {
    const source = readFileSync(sourcePath, "utf8");

    expect(source).toContain(
      't("proprietarySystemWarning", { brand: systemBrand })',
    );
    expect(source).not.toMatch(/nécessite des lunettes (DJI|Walksnail|HDZero)/);
  });
});
