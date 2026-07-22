import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FramePublicationError } from "../../../../server/frame-publication";
import { MotorPublicationError } from "../../../../server/motor-publication";
import { BatteryPublicationError } from "../../../../server/battery-publication/battery-publication-errors";
import { EscPublicationError } from "../../../../server/esc-publication/esc-publication-errors";
import { FlightControllerPublicationError } from "../../../../server/flight-controller-publication/flight-controller-publication-errors";
import {
  ProviderPublicationDraftError,
  ProviderPublicationReadinessError,
} from "../../../../server/provider-publication-readiness";
import {
  resolveBatteryInitialPublicationEvaluationFailure,
  resolveEscInitialPublicationEvaluationFailure,
  resolveFlightControllerInitialPublicationEvaluationFailure,
  resolveFrameInitialPublicationEvaluationFailure,
  resolveMotorInitialPublicationEvaluationFailure,
  resolvePropellerInitialPublicationEvaluationFailure,
} from "./provider-product-component-publication-initial-evaluation-error";

function expectThrownByIdentity(
  operation: () => void,
  expectedError: Error,
) {
  let thrown: unknown;

  try {
    operation();
  } catch (error) {
    thrown = error;
  }

  expect(thrown).toBe(expectedError);
}

describe("initial component publication evaluation errors", () => {
  it("returns the safe Flight Controller fallback and propagates unknown errors", () => {
    for (const code of [
      "invalid-input",
      "unsupported-category",
      "unsupported-version",
      "invalid-database-data",
      "repository-error",
    ] as const) {
      expect(
        resolveFlightControllerInitialPublicationEvaluationFailure(
          new FlightControllerPublicationError(code, "Diagnostic interne."),
        ),
      ).toBe("unavailable");
    }
    expect(
      resolveFlightControllerInitialPublicationEvaluationFailure(
        new FlightControllerPublicationError(
          "provider-product-not-found",
          "Produit fournisseur introuvable.",
        ),
      ),
    ).toBe("not-found");

    const unknown = new Error("Programming failure.");
    expectThrownByIdentity(
      () =>
        resolveFlightControllerInitialPublicationEvaluationFailure(unknown),
      unknown,
    );
  });

  it("uses only the safe Flight Controller unavailable message", () => {
    const page = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );
    expect(page).toContain(
      "resolveFlightControllerInitialPublicationEvaluationFailure(error)",
    );
    expect(page).toContain(
      "Le brouillon contrôleur de vol est temporairement indisponible.",
    );
    expect(page).not.toContain("DATABASE_URL");
  });

  it("returns the safe ESC fallback and propagates unknown errors", () => {
    for (const code of [
      "invalid-input", "unsupported-category", "unsupported-version",
      "invalid-database-data", "repository-error",
    ] as const) {
      expect(
        resolveEscInitialPublicationEvaluationFailure(
          new EscPublicationError(code, "Diagnostic interne."),
        ),
      ).toBe("unavailable");
    }
    expect(
      resolveEscInitialPublicationEvaluationFailure(
        new EscPublicationError(
          "provider-product-not-found",
          "Produit fournisseur introuvable.",
        ),
      ),
    ).toBe("not-found");
    const unknown = new Error("Programming failure.");
    expectThrownByIdentity(
      () => resolveEscInitialPublicationEvaluationFailure(unknown),
      unknown,
    );
  });

  it("returns a safe fallback for nominal battery source errors", () => {
    const page = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );

    for (const code of [
      "invalid-input",
      "unsupported-category",
      "unsupported-version",
      "invalid-database-data",
      "repository-error",
    ] as const) {
      expect(
        resolveBatteryInitialPublicationEvaluationFailure(
          new BatteryPublicationError(code, "Diagnostic interne."),
        ),
      ).toBe("unavailable");
    }

    expect(page).toContain(
      "resolveBatteryInitialPublicationEvaluationFailure(error)",
    );
    expect(page).toContain(
      "Le brouillon batterie est temporairement indisponible.",
    );
  });

  it("preserves battery not-found and propagates unknown errors", () => {
    expect(
      resolveBatteryInitialPublicationEvaluationFailure(
        new BatteryPublicationError(
          "provider-product-not-found",
          "Produit fournisseur introuvable.",
        ),
      ),
    ).toBe("not-found");

    const error = new Error("Programming failure.");
    expectThrownByIdentity(
      () => resolveBatteryInitialPublicationEvaluationFailure(error),
      error,
    );
  });

  it("returns a safe fallback for an incompatible frame extraction", () => {
    const page = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );

    expect(
      resolveFrameInitialPublicationEvaluationFailure(
        new FramePublicationError(
          "unsupported-category",
          "L'extraction courante n'est pas une extraction frame.",
        ),
      ),
    ).toBe("unavailable");
    expect(page).toContain(
      "resolveFrameInitialPublicationEvaluationFailure(error)",
    );
    expect(page).toContain(
      "Le brouillon frame est temporairement indisponible.",
    );
    expect(page).toContain("Brouillon non disponible");
  });

  it("returns a safe fallback for invalid frame source and draft data", () => {
    for (const error of [
      new FramePublicationError(
        "invalid-database-data",
        "Source frame incohérente.",
      ),
      new FramePublicationError(
        "repository-error",
        "Lecture frame impossible.",
      ),
      new ProviderPublicationDraftError(
        "invalid-input",
        "Draft frame invalide.",
      ),
      new ProviderPublicationDraftError(
        "unsupported-category",
        "Catégorie frame incompatible.",
      ),
      new ProviderPublicationDraftError(
        "unsupported-version",
        "Version frame incompatible.",
      ),
    ]) {
      expect(
        resolveFrameInitialPublicationEvaluationFailure(error),
      ).toBe("unavailable");
    }
  });

  it("propagates unknown and non-source frame errors by identity", () => {
    for (const error of [
      new Error("Programming failure."),
      new FramePublicationError(
        "quality-blocked",
        "Qualité frame bloquée.",
      ),
      new FramePublicationError(
        "invalid-input",
        "Entrée frame invalide.",
      ),
    ]) {
      expectThrownByIdentity(
        () => resolveFrameInitialPublicationEvaluationFailure(error),
        error,
      );
    }
  });

  it("preserves the historical frame not-found outcome", () => {
    expect(
      resolveFrameInitialPublicationEvaluationFailure(
        new FramePublicationError(
          "provider-product-not-found",
          "Produit fournisseur introuvable.",
        ),
      ),
    ).toBe("not-found");
  });

  it("returns a safe fallback for an incompatible propeller extraction", () => {
    const page = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );

    expect(
      resolvePropellerInitialPublicationEvaluationFailure(
        new ProviderPublicationDraftError(
          "unsupported-category",
          "Only propeller publication drafts are supported.",
        ),
      ),
    ).toBe("unavailable");
    expect(page).toContain(
      "resolvePropellerInitialPublicationEvaluationFailure(error)",
    );
    expect(page).toContain(
      "Le brouillon hélice est temporairement indisponible.",
    );
  });

  it("returns a safe fallback for invalid propeller source and draft data", () => {
    for (const error of [
      new ProviderPublicationReadinessError(
        "invalid-database-data",
        "Source propeller incohérente.",
      ),
      new ProviderPublicationReadinessError(
        "repository-error",
        "Lecture propeller impossible.",
      ),
      new ProviderPublicationDraftError(
        "invalid-input",
        "Draft propeller invalide.",
      ),
      new ProviderPublicationDraftError(
        "unsupported-version",
        "Version propeller incompatible.",
      ),
    ]) {
      expect(
        resolvePropellerInitialPublicationEvaluationFailure(error),
      ).toBe("unavailable");
    }
  });

  it("propagates unknown and invalid loader propeller errors by identity", () => {
    for (const error of [
      new Error("Programming failure."),
      new ProviderPublicationReadinessError(
        "invalid-input",
        "Identifiant propeller invalide.",
      ),
    ]) {
      expectThrownByIdentity(
        () =>
          resolvePropellerInitialPublicationEvaluationFailure(error),
        error,
      );
    }
  });

  it("keeps the safe motor fallback and generic withdrawal wiring", () => {
    const page = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );
    expect(
      resolveMotorInitialPublicationEvaluationFailure(
        new MotorPublicationError(
          "unsupported-category",
          "Extraction moteur incompatible.",
        ),
      ),
    ).toBe("unavailable");
    expect(
      resolveMotorInitialPublicationEvaluationFailure(
        new MotorPublicationError(
          "provider-product-not-found",
          "Produit fournisseur introuvable.",
        ),
      ),
    ).toBe("not-found");
    expect(page).toContain(
      "Le brouillon moteur est temporairement indisponible.",
    );
    expect(page).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
  });
});
