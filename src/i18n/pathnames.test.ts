import { describe, expect, it } from "vitest";
import {
  getLanguageSwitchPathname,
  getLocalizedPathname,
  parseInternalPathname,
} from "./pathnames";

describe("getLocalizedPathname", () => {
  it("laisse la locale par défaut sans préfixe", () => {
    expect(getLocalizedPathname("fr", "/builder")).toBe("/builder");
    expect(getLocalizedPathname("fr", "/")).toBe("/");
  });

  it("préfixe les autres locales", () => {
    expect(getLocalizedPathname("en", "/builder")).toBe("/en/builder");
  });

  it("émet /en sans barre oblique finale pour la racine", () => {
    expect(getLocalizedPathname("en", "/")).toBe("/en");
  });
});

describe("parseInternalPathname", () => {
  it("accepte un chemin interne", () => {
    expect(parseInternalPathname("/builder/select/frame")).toBe(
      "/builder/select/frame",
    );
    expect(parseInternalPathname("/en")).toBe("/en");
  });

  it("retire la query et le fragment", () => {
    expect(parseInternalPathname("/builder?x=1")).toBe("/builder");
    expect(parseInternalPathname("/builder#section")).toBe("/builder");
  });

  it("refuse toute destination hors site", () => {
    expect(parseInternalPathname("//evil.example")).toBe("/");
    expect(parseInternalPathname("https://evil.example/x")).toBe("/");
    expect(parseInternalPathname("/\\evil.example")).toBe("/");
    expect(parseInternalPathname("builder")).toBe("/");
  });

  it("refuse les caractères de contrôle et les valeurs non-string", () => {
    expect(parseInternalPathname("/build\u0000er")).toBe("/");
    expect(parseInternalPathname("/build\u001Fer")).toBe("/");
    expect(parseInternalPathname(undefined)).toBe("/");
    expect(parseInternalPathname(42)).toBe("/");
  });
});

describe("getLanguageSwitchPathname", () => {
  it("conserve la page courante en passant de FR à EN", () => {
    expect(getLanguageSwitchPathname("/builder/select/frame", "en")).toBe(
      "/en/builder/select/frame",
    );
  });

  it("conserve la page courante en passant de EN à FR", () => {
    expect(getLanguageSwitchPathname("/en/builder/select/frame", "fr")).toBe(
      "/builder/select/frame",
    );
  });

  it("bascule la racine dans les deux sens", () => {
    expect(getLanguageSwitchPathname("/", "en")).toBe("/en");
    expect(getLanguageSwitchPathname("/en", "fr")).toBe("/");
    expect(getLanguageSwitchPathname("/en/", "fr")).toBe("/");
  });

  it("est idempotent quand la locale cible est déjà active", () => {
    expect(getLanguageSwitchPathname("/en/components", "en")).toBe(
      "/en/components",
    );
    expect(getLanguageSwitchPathname("/components", "fr")).toBe("/components");
  });

  it("ne confond pas un chemin commençant par les lettres de la locale", () => {
    expect(getLanguageSwitchPathname("/enclosure", "en")).toBe("/en/enclosure");
    expect(getLanguageSwitchPathname("/en/enclosure", "fr")).toBe("/enclosure");
  });

  it("renvoie vers l’accueil depuis les routes non localisées", () => {
    expect(getLanguageSwitchPathname("/review", "en")).toBe("/en");
    expect(getLanguageSwitchPathname("/review/abc", "en")).toBe("/en");
    expect(getLanguageSwitchPathname("/health", "en")).toBe("/en");
  });

  it("garde le build partagé en changeant de langue (page localisée)", () => {
    expect(getLanguageSwitchPathname("/build/some-id", "en")).toBe("/en/build/some-id");
    expect(getLanguageSwitchPathname("/en/build/some-id", "fr")).toBe("/build/some-id");
  });

  it("préserve les segments profonds et encodés", () => {
    expect(
      getLanguageSwitchPathname(
        "/builder/components/fc-esc-stack/sologood-f405-55a-stack",
        "en",
      ),
    ).toBe("/en/builder/components/fc-esc-stack/sologood-f405-55a-stack");
  });
});
