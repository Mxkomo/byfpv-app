import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sourcePath =
  "src/app/[locale]/builder/components/[category]/[slug]/component-compatibility-panel.tsx";

describe("contraste du panneau de compatibilité", () => {
  it("utilise les tokens sombres du Builder pour le CTA désactivé", () => {
    const source = readFileSync(sourcePath, "utf8");

    expect(source).toContain(
      "disabled:bg-[var(--byfpv-surface-raised)]",
    );
    expect(source).toContain("disabled:border-[var(--byfpv-border)]");
    expect(source).toContain("disabled:text-[var(--byfpv-muted)]");
    expect(source).toContain("disabled:opacity-100");
    expect(source).not.toContain("disabled:bg-zinc-100");
  });
});
