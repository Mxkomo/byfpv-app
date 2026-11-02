import { describe, expect, it } from "vitest";
import { getLegacyBuilderCatalogRedirectPath, resolveLegacyCatalogRedirect } from "./legacy-builder-catalog-redirect";

const resolve = (query: string) => resolveLegacyCatalogRedirect(new URLSearchParams(query));

describe("redirection des anciens liens du catalogue du Builder", () => {
  it("catégorie, recherche et tri conservés", () => {
    expect(resolve("q=cherry&category=video-antenna&sort=price-asc&status=compatible")).toEqual({
      pathname: "/components/video-antenna",
      query: { q: "cherry", sort: "price-asc" },
    });
    expect(resolve("category=motor&sort=price-desc")).toEqual({ pathname: "/components/motor", query: { sort: "price-desc" } });
  });

  it("tris par nom ramenés au tri par nom, tri par poids abandonné", () => {
    expect(resolve("category=frame&sort=name-desc").query).toEqual({ sort: "name" });
    expect(resolve("category=frame&sort=weight-asc").query).toEqual({});
  });

  it("sans catégorie (ou catégorie inconnue) : l'accueil du catalogue", () => {
    expect(resolve("")).toEqual({ pathname: "/components", query: {} });
    expect(resolve("q=xing&category=nope")).toEqual({ pathname: "/components", query: {} });
  });

  it("chemin complet pour le proxy : langue gardée, recherche encodée, autres pages ignorées", () => {
    const params = new URLSearchParams("q=été&category=video-antenna&sort=price-asc");
    expect(getLegacyBuilderCatalogRedirectPath("/builder/catalog", params)).toBe("/components/video-antenna?q=%C3%A9t%C3%A9&sort=price-asc");
    expect(getLegacyBuilderCatalogRedirectPath("/en/builder/catalog", params)).toBe("/en/components/video-antenna?q=%C3%A9t%C3%A9&sort=price-asc");
    expect(getLegacyBuilderCatalogRedirectPath("/fr/builder/catalog/", new URLSearchParams())).toBe("/components");
    expect(getLegacyBuilderCatalogRedirectPath("/builder/compare", params)).toBeNull();
    expect(getLegacyBuilderCatalogRedirectPath("/builder/catalog/x", params)).toBeNull();
  });
});
