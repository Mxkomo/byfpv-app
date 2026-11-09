import { SITE_URL } from "../../lib/site-url";

/** schema.org Article for a guide page (Google's Article rich result):
 * headline, image, dates and author/publisher. */
export function buildGuideArticleJsonLd({
  url,
  imageUrl,
  headline,
  description,
  locale,
  publishedAt,
  updatedAt,
}: {
  url: string;
  imageUrl: string;
  headline: string;
  description: string;
  locale: string;
  publishedAt: string;
  updatedAt: string;
}) {
  const byfpv = { "@type": "Organization", name: "ByFPV", url: SITE_URL };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline,
    description,
    inLanguage: locale,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    image: [imageUrl],
    datePublished: publishedAt,
    dateModified: updatedAt,
    author: byfpv,
    publisher: byfpv,
  };
}

/** JSON for an inline <script type="application/ld+json">: "<" escaped so
 * no string in it can close the script tag (Next.js JSON-LD guide). */
export function serializeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
