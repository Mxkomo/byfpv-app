import { describe, expect, it } from "vitest";
import { getLocalizedAlternates } from "./alternates";

describe("getLocalizedAlternates", () => {
  it("la version FR est canonique sur elle-même, sans préfixe", () => {
    expect(getLocalizedAlternates("fr", "/community")).toEqual({
      canonical: "/community",
      languages: { fr: "/community", en: "/en/community", "x-default": "/community" },
    });
  });

  it("la version EN est canonique sur /en, jamais sur la FR", () => {
    expect(getLocalizedAlternates("en", "/builder/catalog")).toEqual({
      canonical: "/en/builder/catalog",
      languages: {
        fr: "/builder/catalog",
        en: "/en/builder/catalog",
        "x-default": "/builder/catalog",
      },
    });
  });

  it("gère l'accueil", () => {
    expect(getLocalizedAlternates("en", "/")).toMatchObject({
      canonical: "/en",
      languages: { fr: "/", en: "/en", "x-default": "/" },
    });
  });
});
