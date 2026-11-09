import { describe, expect, it } from "vitest";
import { buildGuideArticleJsonLd, serializeJsonLd } from "./guide-json-ld";

describe("buildGuideArticleJsonLd", () => {
  it("un Article avec titre, image, dates et auteur", () => {
    const jsonLd = buildGuideArticleJsonLd({
      url: "https://www.byfpv.app/en/guides/test-guide",
      imageUrl: "https://www.byfpv.app/en/guides/test-guide/opengraph-image",
      headline: "Test guide",
      description: "A guide.",
      locale: "en",
      publishedAt: "2026-11-01",
      updatedAt: "2026-11-09",
    });
    expect(jsonLd).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "Test guide",
      inLanguage: "en",
      image: ["https://www.byfpv.app/en/guides/test-guide/opengraph-image"],
      datePublished: "2026-11-01",
      dateModified: "2026-11-09",
      mainEntityOfPage: { "@id": "https://www.byfpv.app/en/guides/test-guide" },
      author: { "@type": "Organization", name: "ByFPV" },
    });
  });

  it("aucun texte ne peut fermer la balise <script>", () => {
    const json = serializeJsonLd({ headline: "</script><script>alert(1)</script>" });
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual({ headline: "</script><script>alert(1)</script>" });
  });
});
