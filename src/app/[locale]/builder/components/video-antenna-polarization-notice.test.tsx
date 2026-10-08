import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sourcePath =
  "src/app/[locale]/builder/components/video-antenna-polarization-notice.tsx";
const resultPagePath = "src/app/[locale]/builder/result/result-page.tsx";

describe("VideoAntennaPolarizationNotice", () => {
  it("est un encart informatif non bloquant (role status, pas alert/danger)", () => {
    const source = readFileSync(sourcePath, "utf8");

    expect(source).toContain('role="status"');
    expect(source).not.toContain('role="alert"');
    expect(source).not.toContain("byfpv-danger");
  });

  it("génère le message dynamiquement depuis la polarisation plutôt qu'en dur", () => {
    const source = readFileSync(sourcePath, "utf8");

    expect(source).toContain('t("polarizationNotice", { polarization })');
  });

  it("garde le rappel quand la polarisation n'est pas communiquée, avec son propre message", () => {
    const source = readFileSync(sourcePath, "utf8");
    const messages = JSON.parse(readFileSync("messages/fr.json", "utf8")) as { Builder: { result: Record<string, string> } };
    const english = JSON.parse(readFileSync("messages/en.json", "utf8")) as { Builder: { result: Record<string, string> } };

    expect(source).toContain('polarization === null ? t("polarizationUnknownNotice")');
    expect(messages.Builder.result.polarizationUnknownNotice).toMatch(/n’est pas communiquée/);
    expect(english.Builder.result.polarizationUnknownNotice).toMatch(/isn't stated/);
  });
});

describe("BuilderResultPage — encart polarisation antenne vidéo", () => {
  it("n'affiche l'encart que si une antenne vidéo est résolue (jamais inconditionnellement)", () => {
    const source = readFileSync(resultPagePath, "utf8");

    expect(source).toContain("result.resolvedComponents.videoAntenna ?");
    expect(source).toContain("<VideoAntennaPolarizationNotice");
    expect(source).toContain(
      "result.resolvedComponents.videoAntenna.specifications",
    );
  });
});
