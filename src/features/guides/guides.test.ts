import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import { CATALOG_CATEGORY_SLUGS } from "../../app/[locale]/components/catalog-categories";
import {
  ANTENNA_CONNECTORS_GUIDE_ID,
  findGuideById,
  findGuideBySlug,
  getGuidePath,
  GUIDE_LOCALES,
  GUIDES,
  VIDEO_SYSTEMS_GUIDE_ID,
  type GuideLocale,
} from "./guides";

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
      const hrefs = guide.related.map((link) => ({ href: link.href, locale: null as GuideLocale | null }));
      for (const locale of GUIDE_LOCALES) {
        const mdx = readFileSync(join(CONTENT_DIR, `${guide.id}.${locale}.mdx`), "utf8");
        expect(mdx, "pas d'URL absolue du site : le lien ne serait pas localisé").not.toMatch(/byfpv\.app/);
        hrefs.push(...[...mdx.matchAll(/\]\((\/[^)]*)\)/g)].map((match) => ({ href: match[1]!, locale })));
      }
      expect(hrefs.length).toBeGreaterThan(0);
      for (const { href, locale } of hrefs) {
        const path = href.split("?")[0]!;
        expect(path, href).not.toMatch(/^\/en(\/|$)/);
        // A link to another guide uses that guide's slug in the text's own
        // language: the other language's slug would cost a redirect.
        const guideSlugs = GUIDES.map((other) => `/guides/${other.slugs[locale ?? "fr"]}`);
        expect([...knownPrefixes, ...guideSlugs].includes(path), `${locale} ${href}`).toBe(true);
      }
    }
  });

  it("les deux guides se citent l'un l'autre dans chaque langue", () => {
    const pairs = [
      [ANTENNA_CONNECTORS_GUIDE_ID, VIDEO_SYSTEMS_GUIDE_ID],
      [VIDEO_SYSTEMS_GUIDE_ID, ANTENNA_CONNECTORS_GUIDE_ID],
    ] as const;
    for (const [from, to] of pairs) {
      for (const locale of GUIDE_LOCALES) {
        const mdx = readFileSync(join(CONTENT_DIR, `${from}.${locale}.mdx`), "utf8");
        expect(mdx, `${from}.${locale} → ${to}`).toContain(`](${getGuidePath(findGuideById(to)!, locale)})`);
      }
    }
  });
});
