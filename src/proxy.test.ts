import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  getUnprefixedMetadataImageRewritePath,
  isMetadataImagePath,
  proxy,
} from "./proxy";

describe("proxy des routes de sélection Builder", () => {
  it("laisse la route native FC + ESC Stack atteindre l’App Router", () => {
    const response = proxy();

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("ne valide pas les catégories Builder avec le registre des composants unitaires", () => {
    const source = readFileSync(new URL("./proxy.ts", import.meta.url), "utf8");

    expect(source).not.toContain("PUBLIC_COMPONENT_ROUTE_SLUGS");
    expect(source).not.toContain("isBuilderComponentRouteSlug");
    expect(source).not.toContain("BUILDER_COMPONENT_ROUTE_SLUGS");
  });
});

describe("images Open Graph générées par fichier", () => {
  it.each([
    "/fr/community/527e162b-715f-4433-b033-763133531ae1/opengraph-image",
    "/en/builder/components/esc/iflight-blitz-e55s-esc/opengraph-image",
    "/fr/opengraph-image",
    "/en/build/5aea2e44/opengraph-image",
    "/fr/community/x/twitter-image",
  ])("sert %s sans redirection de locale", (pathname) => {
    expect(isMetadataImagePath(pathname)).toBe(true);
  });

  it.each([
    "/community/opengraph-image-guide",
    "/builder/components/esc/opengraph-image-esc",
    "/fr/community",
  ])("laisse le routage de locale traiter %s", (pathname) => {
    expect(isMetadataImagePath(pathname)).toBe(false);
  });
});

describe("images Open Graph sans préfixe de locale", () => {
  it("sert l'image des builds partagés avant la localisation depuis la version FR", () => {
    expect(
      getUnprefixedMetadataImageRewritePath("/build/5aea2e44/opengraph-image"),
    ).toBe("/fr/build/5aea2e44/opengraph-image");
    expect(getUnprefixedMetadataImageRewritePath("/opengraph-image")).toBe(
      "/fr/opengraph-image",
    );
  });

  it("ne touche ni aux images déjà préfixées ni aux pages", () => {
    expect(
      getUnprefixedMetadataImageRewritePath("/en/build/5aea2e44/opengraph-image"),
    ).toBeNull();
    expect(
      getUnprefixedMetadataImageRewritePath("/fr/build/5aea2e44/opengraph-image"),
    ).toBeNull();
    expect(getUnprefixedMetadataImageRewritePath("/build/5aea2e44")).toBeNull();
  });
});
