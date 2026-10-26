import { describe, expect, it } from "vitest";
import { getLocalizedAlternates, getLocalizedAlternatesForPaths } from "./alternates";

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

describe("getLocalizedAlternatesForPaths", () => {
  const paths = { fr: "/builds/drone-fpv-5-pouces", en: "/builds/5-inch-fpv-build" };

  it("chaque langue est canonique sur son propre chemin traduit", () => {
    expect(getLocalizedAlternatesForPaths("fr", paths)).toEqual({
      canonical: "/builds/drone-fpv-5-pouces",
      languages: {
        fr: "/builds/drone-fpv-5-pouces",
        en: "/en/builds/5-inch-fpv-build",
        "x-default": "/builds/drone-fpv-5-pouces",
      },
    });
    expect(getLocalizedAlternatesForPaths("en", paths).canonical).toBe("/en/builds/5-inch-fpv-build");
  });
});
