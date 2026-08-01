import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  MotorPublicationQualityAssessment,
  MotorPublicationQualityBlocker,
  MotorPublicationQualityWarning,
} from "../../../../server/motor-publication-quality/motor-publication-quality-types";
import type {
  ProviderProductComponentPublicationActionState,
} from "../../../../server/provider-product-component-publication-action";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
} from "../../../../server/provider-product-component-publication-evaluation";
import type {
  DraftField,
} from "../../../../server/provider-publication-readiness";
import type {
  MotorProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness/motor-publication-draft";
import {
  createMotorPublicationFormValues,
  createMotorQualityAcknowledgementValue,
  hasValidatedMotorPublicationPreview,
  type LastSuccessfulMotorPublicationPreview,
  ProviderProductMotorPublicationForm,
  resolveMotorPublicationDisplayedPreview,
} from "./provider-product-motor-publication-form";

const fingerprint = `motor-quality-v1:${"a".repeat(64)}`;

function missing<T>(): DraftField<T> {
  return { status: "missing", source: "missing" };
}

function suggested<T>(value: T): DraftField<T> {
  return {
    status: "suggested",
    source: "extracted",
    value,
    confidence: "medium",
    evidence: "Scan fournisseur",
    requiresHumanConfirmation: true,
    variantSensitive: false,
  };
}

const draft = {
  providerProductId: "provider-motor",
  category: "motor",
  reviewedCategory: "motor",
  identity: {
    brand: suggested("T-Motor"),
    model: suggested("F60 Pro V"),
    slug: suggested("t-motor-f60-pro-v"),
    description: suggested<string | null>("Moteur freestyle"),
    imageUrl: suggested<string | null>("https://example.test/motor.jpg"),
  },
  specifications: {
    stator_width_mm: suggested(22),
    stator_height_mm: suggested(7),
    kv: suggested(1950),
    mount_pattern_mm: suggested("16x16"),
    propeller_mount_type: suggested("standard-shaft"),
    shaft_diameter_mm: suggested(5),
    motor_weight_grams: missing<number>(),
    min_battery_cells: suggested(4),
    max_battery_cells: suggested(6),
  },
  price: { priceCents: null, source: "market-offer-not-global-price" },
  readiness: {
    status: "incomplete",
    missingFields: ["specifications.motor_weight_grams"],
    fieldsRequiringHumanConfirmation: ["identity.brand"],
    lowConfidenceFields: [],
    variantSensitiveFields: [],
    blockingIssues: ["specifications.motor_weight_grams is missing."],
    slugUniquenessCheckRequired: true,
  },
} satisfies MotorProviderProductPublicationDraft;

const blocker = {
  code: "invalid-ready-draft",
  severity: "blocking",
  message: "Le brouillon moteur prêt reste invalide.",
  fields: ["specifications.motor_weight_grams"],
  details: {},
  fingerprint: null,
} satisfies MotorPublicationQualityBlocker;

const warning = {
  code: "classification-unknown",
  severity: "warning",
  message: "La classification moteur doit être confirmée.",
  fields: ["classification"],
  details: {},
  fingerprint,
} satisfies MotorPublicationQualityWarning;

function quality(
  canProceedToPublicationValidation = false,
): MotorPublicationQualityAssessment {
  return {
    blockers: canProceedToPublicationValidation ? [] : [blocker],
    warnings: [warning],
    acknowledgedWarnings: canProceedToPublicationValidation
      ? [warning]
      : [],
    unacknowledgedWarnings: canProceedToPublicationValidation
      ? []
      : [warning],
    staleAcknowledgements: [],
    canProceedToPublicationValidation,
  };
}

function evaluation(
  canProceedToPublicationValidation = false,
): ProviderProductComponentPublicationEvaluationResultFor<"motor"> {
  return {
    category: "motor",
    draft,
    quality: quality(canProceedToPublicationValidation),
  };
}

const previewState = {
  kind: "validated-preview",
  category: "motor",
  parsedForm: {
    category: "motor",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-motor",
        overrides: {
          brand: "Marque preview",
          model: "Modèle preview",
          slug: "moteur-preview",
          description: "Description preview",
          imageUrl: null,
          specifications: {
            stator_width_mm: 23,
            stator_height_mm: 8,
            kv: 1800,
            mount_pattern_mm: "16x16",
            propeller_mount_type: "standard-shaft",
            shaft_diameter_mm: 5,
            motor_weight_grams: 34,
            min_battery_cells: 4,
            max_battery_cells: 6,
          },
        },
        acknowledgedQualityWarnings: [
          { code: warning.code, fingerprint: warning.fingerprint },
        ],
      },
    },
  },
  evaluation: evaluation(true),
} satisfies ProviderProductComponentPublicationActionState;

const action = async (
  state: ProviderProductComponentPublicationActionState,
) => state;

const marketOffer = {
      marketLabel: "France (FR)",
      scope: "listing" as const,
  formattedPrice: "29,90 €",
  affiliateHref: "https://affiliate.example/motor",
  affiliateDisplayValue: "https://affiliate.example/motor",
  availabilityLabel: "Disponible",
};

function render(
  state: ProviderProductComponentPublicationActionState = { kind: "idle" },
  initialEvaluation = evaluation(),
) {
  return renderToStaticMarkup(
    <ProviderProductMotorPublicationForm
      action={action}
      initialState={state}
      initialEvaluation={initialEvaluation}
      marketOffer={marketOffer}
    />,
  );
}

function publishButton(html: string) {
  return html.match(/<button[^>]*value="publish"[^>]*>/)?.[0] ?? "";
}

describe("ProviderProductMotorPublicationForm contract", () => {
  it("does not expose category through FormData", () => {
    expect(render()).not.toContain('name="category"');
  });

  it("does not expose providerProductId through FormData", () => {
    expect(render()).not.toContain('name="providerProductId"');
    expect(render()).not.toContain("provider-motor");
  });

  it("renders the exact motor form field names", () => {
    const html = render();

    for (const name of [
      "brand",
      "model",
      "slug",
      "description",
      "imageUrl",
      "stator_width_mm",
      "stator_height_mm",
      "kv",
      "mount_pattern_mm",
      "propeller_mount_type",
      "shaft_diameter_mm",
      "motor_weight_grams",
      "min_battery_cells",
      "max_battery_cells",
    ]) {
      expect(html).toContain(`name="${name}"`);
    }
    expect(html).not.toContain('name="note"');
  });

  it("renders the shared supplier offer card", () => {
    const html = render();

    expect(html).toContain("Offre fournisseur");
    expect(html).toContain("France (FR)");
    expect(html).toContain("29,90 €");
    expect(html).toContain("https://affiliate.example/motor");
  });

  it("does not submit supplier offer data", () => {
    expect(render()).not.toMatch(
      /name="(?:market|price|currency|affiliateUrl|affiliateHref|productUrl|offerId)"/,
    );
  });

  it("submits the exact preview intent", () => {
    const submitter =
      render().match(/<button[^>]*value="preview"[^>]*>/)?.[0] ?? "";

    expect(submitter).toContain('name="intent"');
  });

  it("submits the exact publish intent", () => {
    const submitter =
      render().match(/<button[^>]*value="publish"[^>]*>/)?.[0] ?? "";

    expect(submitter).toContain('name="intent"');
  });

  it("leaves publication confirmation unchecked by default", () => {
    const confirmation =
      render().match(
        /<input[^>]*name="confirmPublication"[^>]*>/,
      )?.[0] ?? "";

    expect(confirmation).toContain('value="on"');
    expect(confirmation).not.toContain("checked");
  });

  it("keeps publication disabled before a validated preview", () => {
    expect(publishButton(render({ kind: "idle" }, evaluation(true)))).toContain(
      'disabled=""',
    );
  });

  it("preserves the last successful motor preview after an error", () => {
    const remembered = {
      evaluation: previewState.evaluation,
      parsedForm: previewState.parsedForm,
    } satisfies LastSuccessfulMotorPublicationPreview;
    const errorState = {
      kind: "error",
      category: "motor",
      code: "publication-failed",
      message: "Publication impossible.",
      issues: [],
    } satisfies ProviderProductComponentPublicationActionState;
    const displayed = resolveMotorPublicationDisplayedPreview({
      state: errorState,
      lastSuccessfulPreview: remembered,
      initialEvaluation: evaluation(),
    });

    expect(displayed.evaluation).toBe(remembered.evaluation);
    expect(displayed.parsedForm).toBe(remembered.parsedForm);
    expect(
      hasValidatedMotorPublicationPreview({
        state: errorState,
        lastSuccessfulPreview: remembered,
      }),
    ).toBe(true);
    expect(
      createMotorPublicationFormValues(
        errorState,
        draft,
        remembered,
      ).brand,
    ).toBe("Marque preview");
  });
});

describe("ProviderProductMotorPublicationForm readiness and quality", () => {
  it("displays the historical readiness status", () => {
    expect(render()).toContain("Brouillon incomplet");
  });

  it("displays missing motor fields", () => {
    expect(render()).toContain("Poids moteur");
  });

  it("displays fields requiring human confirmation", () => {
    expect(render()).toContain("Confirmations humaines requises");
    expect(render()).toContain("Marque");
  });

  it("displays quality blockers", () => {
    expect(render()).toContain("Le brouillon moteur prêt reste invalide.");
  });

  it("displays quality warnings", () => {
    expect(render()).toContain(
      "La classification moteur doit être confirmée.",
    );
  });

  it("uses exact motor code and fingerprint acknowledgements", () => {
    expect(createMotorQualityAcknowledgementValue(warning)).toBe(
      JSON.stringify({
        code: warning.code,
        fingerprint: warning.fingerprint,
      }),
    );
    expect(render()).toContain('name="qualityWarningAcknowledgement"');
  });

  it("keeps motor acknowledgements checked after preview", () => {
    expect(render(previewState)).toMatch(
      /name="qualityWarningAcknowledgement"[^>]*checked/,
    );
  });

  it("uses the exact motor quality decision after preview", () => {
    const blockedPreview = {
      ...previewState,
      evaluation: evaluation(false),
    } satisfies ProviderProductComponentPublicationActionState;

    expect(publishButton(render(blockedPreview))).toContain('disabled=""');
    expect(publishButton(render(previewState))).not.toContain('disabled=""');
  });
});
