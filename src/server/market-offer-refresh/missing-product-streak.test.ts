import { describe, expect, it } from "vitest";
import {
  AliExpressError,
  isAliExpressMissingProductError,
} from "../aliexpress/aliexpress-errors";
import {
  MISSING_PRODUCT_STREAK_THRESHOLD,
  nextOfferRefreshState,
  type OfferRefreshState,
} from "./missing-product-streak";

const fresh: OfferRefreshState = { missingProductStreak: 0, availabilityStatus: "unknown" };

describe("nextOfferRefreshState", () => {
  it("passe l'offre en indisponible après N réponses « sans produit » consécutives", () => {
    let state = fresh;
    for (let day = 1; day < MISSING_PRODUCT_STREAK_THRESHOLD; day += 1) {
      state = nextOfferRefreshState(state, "product-missing");
      expect(state).toEqual({ missingProductStreak: day, availabilityStatus: "unknown" });
    }

    state = nextOfferRefreshState(state, "product-missing");

    expect(state).toEqual({
      missingProductStreak: MISSING_PRODUCT_STREAK_THRESHOLD,
      availabilityStatus: "unavailable",
    });
  });

  it("remet le compteur à zéro dès que la fiche produit revient", () => {
    const state = nextOfferRefreshState(
      { missingProductStreak: 2, availabilityStatus: "unknown" },
      "product-found",
    );

    expect(state).toEqual({ missingProductStreak: 0, availabilityStatus: "unknown" });
  });

  it("rend de nouveau proposable une offre indisponible dont l'annonce revient", () => {
    expect(
      nextOfferRefreshState(
        { missingProductStreak: 5, availabilityStatus: "unavailable" },
        "product-found",
      ),
    ).toEqual({ missingProductStreak: 0, availabilityStatus: "unknown" });
  });

  it("ne change rien sur une erreur non concluante (réseau, API distante)", () => {
    const state = { missingProductStreak: 2, availabilityStatus: "unknown" } as const;

    expect(nextOfferRefreshState(state, "inconclusive")).toBe(state);
  });

  it("n'interrompt pas la série sur une erreur non concluante", () => {
    let state = nextOfferRefreshState(fresh, "product-missing");
    state = nextOfferRefreshState(state, "inconclusive");
    state = nextOfferRefreshState(state, "product-missing");
    state = nextOfferRefreshState(state, "product-missing");

    expect(state.availabilityStatus).toBe("unavailable");
  });
});

describe("isAliExpressMissingProductError", () => {
  it("reconnaît la réponse « détail sans produit »", () => {
    expect(
      isAliExpressMissingProductError(
        new AliExpressError({
          category: "invalid-response",
          message: "Réponse AliExpress détail sans produit.",
        }),
      ),
    ).toBe(true);
  });

  it.each([
    new AliExpressError({ category: "remote-api", message: "Erreur API AliExpress distante." }),
    new AliExpressError({ category: "network", message: "Réseau indisponible." }),
    new Error("Réponse AliExpress détail sans produit."),
  ])("ne confond pas les autres erreurs (%#)", (error) => {
    expect(isAliExpressMissingProductError(error)).toBe(false);
  });
});
