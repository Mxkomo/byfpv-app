import { describe, expect, it } from "vitest";
import {
  createMarketSelectorViewModel,
  DEFAULT_MARKET_COUNTRY_CODE,
  isMarketCountryCode,
  parseMarketActionInput,
  parseMarketCountryCode,
  PUBLIC_MARKET_SELECTOR_COUNTRY_CODES,
  resolveMarketCountryCodePreference,
  SUPPORTED_MARKETS,
} from "./market-context";

describe("market context canonical markets", () => {
  it("supporte FR", () => {
    expect(isMarketCountryCode("FR")).toBe(true);
  });

  it("supporte BE", () => {
    expect(isMarketCountryCode("BE")).toBe(true);
  });

  it("supporte PL", () => {
    expect(isMarketCountryCode("PL")).toBe(true);
  });

  it("refuse un code inconnu", () => {
    expect(isMarketCountryCode("US")).toBe(false);
  });

  it("garde une source canonique sans doublon", () => {
    const countryCodes = SUPPORTED_MARKETS.map((market) => market.countryCode);

    expect(new Set(countryCodes).size).toBe(countryCodes.length);
  });
});

describe("market context parsing", () => {
  it("accepte un code uppercase valide", () => {
    expect(parseMarketCountryCode("FR")).toBe("FR");
  });

  it("normalise un code lowercase", () => {
    expect(parseMarketCountryCode("fr")).toBe("FR");
  });

  it("supprime les espaces", () => {
    expect(parseMarketCountryCode("  BE  ")).toBe("BE");
  });

  it("refuse une chaîne vide", () => {
    expect(parseMarketCountryCode("   ")).toBeNull();
  });

  it("refuse une entrée non-string", () => {
    expect(parseMarketCountryCode(["FR"])).toBeNull();
    expect(parseMarketCountryCode({ countryCode: "FR" })).toBeNull();
    expect(parseMarketCountryCode(123)).toBeNull();
  });
});

describe("market context preference reading", () => {
  it("lit un cookie FR", () => {
    expect(resolveMarketCountryCodePreference("FR")).toBe("FR");
  });

  it("lit un cookie BE", () => {
    expect(resolveMarketCountryCodePreference("BE")).toBe("BE");
  });

  it("retombe sur FR si le cookie est invalide", () => {
    expect(resolveMarketCountryCodePreference("US")).toBe(
      DEFAULT_MARKET_COUNTRY_CODE,
    );
  });

  it("retombe sur FR si le cookie est absent", () => {
    expect(resolveMarketCountryCodePreference(undefined)).toBe(
      DEFAULT_MARKET_COUNTRY_CODE,
    );
  });
});

describe("market context action input", () => {
  it("accepte une valeur valide", () => {
    expect(parseMarketActionInput({ countryCode: "DE", returnTo: "/" })).toEqual({
      countryCode: "DE",
      returnTo: "/",
    });
  });

  it("refuse une valeur invalide", () => {
    expect(parseMarketActionInput({ countryCode: "US", returnTo: "/" })).toBeNull();
  });

  it("accepte le chemin local /", () => {
    expect(parseMarketActionInput({ countryCode: "FR", returnTo: "/" })?.returnTo).toBe(
      "/",
    );
  });

  it("accepte le chemin local /review", () => {
    expect(
      parseMarketActionInput({ countryCode: "FR", returnTo: "/review" })?.returnTo,
    ).toBe("/review");
  });

  it("accepte le chemin local /builder", () => {
    expect(
      parseMarketActionInput({ countryCode: "FR", returnTo: "/builder" })?.returnTo,
    ).toBe("/builder");
  });

  it("accepte le chemin local /components/motor", () => {
    expect(
      parseMarketActionInput({
        countryCode: "FR",
        returnTo: "/components/motor",
      })?.returnTo,
    ).toBe("/components/motor");
  });

  it("refuse une URL externe", () => {
    expect(
      parseMarketActionInput({
        countryCode: "FR",
        returnTo: "https://evil.example",
      })?.returnTo,
    ).toBe("/");
    expect(
      parseMarketActionInput({ countryCode: "FR", returnTo: "//evil.example" })
        ?.returnTo,
    ).toBe("/");
    expect(
      parseMarketActionInput({ countryCode: "FR", returnTo: "javascript:alert(1)" })
        ?.returnTo,
    ).toBe("/");
  });

  it("refuse une URL protocol-relative", () => {
    expect(
      parseMarketActionInput({ countryCode: "FR", returnTo: "//evil.example" })
        ?.returnTo,
    ).toBe("/");
  });

  it("refuse un chemin contenant un backslash", () => {
    expect(
      parseMarketActionInput({ countryCode: "FR", returnTo: "/\\evil.example" })
        ?.returnTo,
    ).toBe("/");
    expect(
      parseMarketActionInput({ countryCode: "FR", returnTo: "\\\\evil.example" })
        ?.returnTo,
    ).toBe("/");
  });
});

describe("market selector presentation", () => {
  it("contient les 8 marchés", () => {
    expect(createMarketSelectorViewModel("FR").options).toHaveLength(8);
  });

  it("expose le label France", () => {
    expect(createMarketSelectorViewModel("FR").activeLabel).toBe("France");
  });

  it("expose le label Belgique", () => {
    expect(createMarketSelectorViewModel("BE").activeLabel).toBe("Belgique");
  });

  it("expose le marché actif", () => {
    expect(createMarketSelectorViewModel("PL")).toMatchObject({
      activeCountryCode: "PL",
      activeLabel: "Pologne",
    });
  });

  it("ne contient aucune donnée sensible dans le view model", () => {
    const serialized = JSON.stringify(createMarketSelectorViewModel("FR"));

    expect(serialized).not.toContain("DATABASE_URL");
    expect(serialized).not.toContain("token");
    expect(serialized).not.toContain("secret");
  });

  it("restreint les options à la liste fournie", () => {
    const viewModel = createMarketSelectorViewModel("FR", {
      countryCodes: PUBLIC_MARKET_SELECTOR_COUNTRY_CODES,
    });

    expect(viewModel.options.map((option) => option.value)).toEqual([
      "FR",
      "BE",
      "DE",
      "ES",
      "IT",
      "NL",
    ]);
  });

  it("garde le marché actif même s'il est hors de la liste restreinte", () => {
    const viewModel = createMarketSelectorViewModel("PL", {
      countryCodes: PUBLIC_MARKET_SELECTOR_COUNTRY_CODES,
    });

    expect(viewModel.activeCountryCode).toBe("PL");
    expect(viewModel.activeLabel).toBe("Pologne");
    expect(viewModel.options.some((option) => option.value === "PL")).toBe(
      false,
    );
  });
});

describe("marchés proposés dans le sélecteur public", () => {
  it("se limite à la couverture AliExpress Europe actuelle", () => {
    expect(PUBLIC_MARKET_SELECTOR_COUNTRY_CODES).toEqual([
      "FR",
      "BE",
      "DE",
      "ES",
      "IT",
      "NL",
    ]);
  });

  it("ne propose pas PT ni PL pour l'instant", () => {
    expect(PUBLIC_MARKET_SELECTOR_COUNTRY_CODES).not.toContain("PT");
    expect(PUBLIC_MARKET_SELECTOR_COUNTRY_CODES).not.toContain("PL");
  });

  it("ne référence que des codes réellement supportés", () => {
    const supportedCodes = SUPPORTED_MARKETS.map((market) => market.countryCode);

    for (const code of PUBLIC_MARKET_SELECTOR_COUNTRY_CODES) {
      expect(supportedCodes).toContain(code);
    }
  });
});
