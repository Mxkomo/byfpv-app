import { describe, expect, it } from "vitest";
import { guideEntries } from "./guides-sitemap";
import type { Guide } from "./guides";

const guide: Guide = {
  id: "test",
  slugs: { fr: "guide-test", en: "test-guide" },
  publishedAt: "2026-11-01",
  updatedAt: "2026-11-09",
  related: [],
};

describe("guideEntries", () => {
  it("une entrée par langue, chacune déclarant le chemin traduit de chaque langue", () => {
    const entries = guideEntries([guide]);
    expect(entries.map((entry) => entry.url)).toEqual([
      "https://www.byfpv.app/guides/guide-test",
      "https://www.byfpv.app/en/guides/test-guide",
    ]);
    for (const entry of entries) {
      expect(entry.alternates?.languages).toEqual({
        fr: "https://www.byfpv.app/guides/guide-test",
        en: "https://www.byfpv.app/en/guides/test-guide",
      });
      expect(entry.lastModified).toBe("2026-11-09");
    }
  });
});
