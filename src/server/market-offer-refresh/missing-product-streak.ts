// Règle du job quotidien (scripts/refresh-market-offers.ts) pour détecter
// une annonce retirée par le vendeur : AliExpress répond "sans produit"
// plusieurs jours de suite. Un seul "sans produit" peut être un raté
// ponctuel ; N réponses consécutives valent retrait.

export const MISSING_PRODUCT_STREAK_THRESHOLD = 3;

export type OfferAvailabilityStatus = "available" | "unavailable" | "unknown";

export type OfferRefreshOutcome =
  // la fiche produit a été renvoyée (qu'on ait pu en lire le prix ou non)
  | "product-found"
  // réponse valide, mais sans produit
  | "product-missing"
  // tout le reste (réseau, erreur API distante…) : ne dit rien de l'annonce
  | "inconclusive";

export type OfferRefreshState = Readonly<{
  missingProductStreak: number;
  availabilityStatus: OfferAvailabilityStatus;
}>;

export function nextOfferRefreshState(
  current: OfferRefreshState,
  outcome: OfferRefreshOutcome,
  threshold: number = MISSING_PRODUCT_STREAK_THRESHOLD,
): OfferRefreshState {
  switch (outcome) {
    case "product-found":
      return {
        missingProductStreak: 0,
        // L'annonce est de nouveau servie : elle redevient proposable.
        // "unknown" plutôt que "available" : le job ne lit pas le stock.
        availabilityStatus:
          current.availabilityStatus === "unavailable"
            ? "unknown"
            : current.availabilityStatus,
      };
    case "product-missing": {
      const missingProductStreak = current.missingProductStreak + 1;

      return {
        missingProductStreak,
        availabilityStatus:
          missingProductStreak >= threshold
            ? "unavailable"
            : current.availabilityStatus,
      };
    }
    case "inconclusive":
      return current;
  }
}
