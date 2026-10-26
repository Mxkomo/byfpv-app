import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import {
  findReferenceBuildBySlug,
  REFERENCE_BUILD_LOCALES,
  REFERENCE_BUILDS,
} from "./reference-builds";

const MESSAGES = { fr, en } as const;
const BUILD_MESSAGE_KEYS = ["name", "title", "titleUnderPrice", "h1", "description", "intro", "why"];
const SLOT_FOR_CATEGORY: Record<string, string> = {
  "gps-module": "gpsModuleId",
  buzzer: "buzzerId",
};

describe("REFERENCE_BUILDS", () => {
  it("ids et slugs uniques, slugs d'URL propres", () => {
    const ids = REFERENCE_BUILDS.map((build) => build.id);
    expect(new Set(ids).size).toBe(ids.length);
    const slugs = REFERENCE_BUILDS.flatMap((build) => REFERENCE_BUILD_LOCALES.map((locale) => build.slugs[locale]));
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it("chaque slug retrouve son build et sa langue", () => {
    for (const build of REFERENCE_BUILDS) {
      for (const locale of REFERENCE_BUILD_LOCALES) {
        expect(findReferenceBuildBySlug(build.slugs[locale])).toEqual({ build, locale });
      }
    }
    expect(findReferenceBuildBySlug("inconnu")).toBeNull();
  });

  it("chaque build a tous ses textes en français et en anglais", () => {
    for (const build of REFERENCE_BUILDS) {
      for (const locale of REFERENCE_BUILD_LOCALES) {
        const texts = (MESSAGES[locale].ReferenceBuilds.builds as Record<string, Record<string, string>>)[build.id];
        for (const key of BUILD_MESSAGE_KEYS) {
          expect(texts?.[key]?.trim(), `${locale} ${build.id}.${key}`).toBeTruthy();
        }
        expect(texts?.titleUnderPrice, `${locale} ${build.id}.titleUnderPrice`).toContain("{price}");
      }
    }
  });

  it("une option est bien une pièce du build, une date de revue valide", () => {
    for (const build of REFERENCE_BUILDS) {
      for (const category of build.optionalCategories) {
        const slot = SLOT_FOR_CATEGORY[category];
        expect(slot, category).toBeDefined();
        expect(build.components[slot as keyof typeof build.components], `${build.id} ${category}`).toBeTruthy();
      }
      expect(Number.isNaN(Date.parse(build.reviewedAt))).toBe(false);
    }
  });
});
