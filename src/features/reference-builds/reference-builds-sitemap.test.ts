import { describe, expect, it } from "vitest";
import { referenceBuildEntries } from "./reference-builds-sitemap";
import type { ReferenceBuild } from "./reference-builds";

const build: ReferenceBuild = {
  id: "test",
  slugs: { fr: "drone-fpv-test", en: "test-fpv-build" },
  components: {},
  optionalCategories: [],
  titlePriceCeilingCents: null,
  reviewedAt: "2026-10-26",
};

describe("referenceBuildEntries", () => {
  it("une entrée par langue, chacune déclarant le chemin traduit de chaque langue", () => {
    const entries = referenceBuildEntries([build]);
    expect(entries.map((entry) => entry.url)).toEqual([
      expect.stringMatching(/\/builds\/drone-fpv-test$/),
      expect.stringMatching(/\/en\/builds\/test-fpv-build$/),
    ]);
    for (const entry of entries) {
      expect(entry.alternates?.languages).toEqual({
        fr: expect.stringMatching(/[^n]\/builds\/drone-fpv-test$/),
        en: expect.stringMatching(/\/en\/builds\/test-fpv-build$/),
      });
      expect(entry.lastModified).toBe("2026-10-26");
    }
  });
});
