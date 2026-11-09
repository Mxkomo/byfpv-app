import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import { CATALOG_CATEGORY_SLUGS } from "../../app/[locale]/components/catalog-categories";
import { findGuideById, findGuideBySlug, GUIDE_LOCALES, GUIDES } from "./guides";

const MESSAGES = { fr, en } as const;
const GUIDE_MESSAGE_KEYS = ["metaTitle", "h1", "cardTitle", "description", "relatedTitle"];
const CONTENT_DIR = join(__dirname, "../../content/guides");

function guideTexts(locale: (typeof GUIDE_LOCALES)[number], id: string) {
  return (MESSAGES[locale].Guides.guides as Record<string, Record<string, unknown>>)[id];
}

describe("GUIDES", () => {
  it("ids et slugs uniques, slugs d'URL propres", () => {
    const ids = GUIDES.map((guide) => guide.id);
    expect(new Set(ids).size).toBe(ids.length);
    const slugs = GUIDES.flatMap((guide) => GUIDE_LOCALES.map((locale) => guide.slugs[locale]));
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it("chaque slug retrouve son guide et sa langue", () => {
    for (const guide of GUIDES) {
      expect(findGuideById(guide.id)).toBe(guide);
      for (const locale of GUIDE_LOCALES) {
        expect(findGuideBySlug(guide.slugs[locale])).toEqual({ guide, locale });
      }
    }
    expect(findGuideBySlug("inconnu")).toBeNull();
    expect(findGuideById("inconnu")).toBeNull();
  });

  it("chaque guide a ses textes, son MDX et des dates valides dans chaque langue", () => {
    for (const guide of GUIDES) {
      expect(Number.isNaN(Date.parse(guide.publishedAt))).toBe(false);
      expect(Date.parse(guide.updatedAt)).toBeGreaterThanOrEqual(Date.parse(guide.publishedAt));
      for (const locale of GUIDE_LOCALES) {
        const texts = guideTexts(locale, guide.id);
        for (const key of GUIDE_MESSAGE_KEYS) {
          expect((texts?.[key] as string | undefined)?.trim(), `${locale} ${guide.id}.${key}`).toBeTruthy();
        }
        // Search-result lengths: the title fits, the description isn't cut.
        expect((texts?.metaTitle as string).length).toBeLessThanOrEqual(65);
        expect((texts?.description as string).length).toBeLessThanOrEqual(160);
        for (const link of guide.related) {
          expect((texts?.related as Record<string, string>)?.[link.key], `${locale} related.${link.key}`).toBeTruthy();
        }
        expect(existsSync(join(CONTENT_DIR, `${guide.id}.${locale}.mdx`)), `${guide.id}.${locale}.mdx`).toBe(true);
      }
    }
  });

  it("les liens internes du texte et du bas de page visent de vraies routes, sans préfixe de langue", () => {
    const knownPrefixes = [
      "/builder",
      "/builds",
      "/guides",
      ...CATALOG_CATEGORY_SLUGS.map((category) => `/components/${category}`),
    ];
    for (const guide of GUIDES) {
      const hrefs = [...guide.related.map((link) => link.href)];
      for (const locale of GUIDE_LOCALES) {
        const mdx = readFileSync(join(CONTENT_DIR, `${guide.id}.${locale}.mdx`), "utf8");
        expect(mdx, "pas d'URL absolue du site : le lien ne serait pas localisé").not.toMatch(/byfpv\.app/);
        hrefs.push(...[...mdx.matchAll(/\]\((\/[^)]*)\)/g)].map((match) => match[1]!));
      }
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs) {
        const path = href.split("?")[0]!;
        expect(path, href).not.toMatch(/^\/en(\/|$)/);
        expect(knownPrefixes.some((prefix) => path === prefix), href).toBe(true);
      }
    }
  });
});
