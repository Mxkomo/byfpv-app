import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  ProviderProductComponentPublicationActionState,
} from "../../../../server/provider-product-component-publication-action";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
} from "../../../../server/provider-product-component-publication-evaluation";
import type {
  DraftField,
  PropellerProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness";
import {
  createPropellerPublicationFormValues,
  hasValidatedPropellerPublicationPreview,
  ProviderProductPropellerPublicationForm,
  resolvePropellerPublicationDisplayedPreview,
  type LastSuccessfulPropellerPublicationPreview,
} from "./provider-product-propeller-publication-form";

function missing<T>(): DraftField<T> {
  return { status: "missing", source: "missing" };
}

function suggested<T>(value: T): DraftField<T> {
  return {
    status: "suggested",
    source: "extracted",
    value,
    confidence: "medium",
    evidence: "Fiche fournisseur",
    requiresHumanConfirmation: true,
    variantSensitive: false,
  };
}

const draft = {
  providerProductId: "provider-product-propeller",
  reviewedCategory: "propeller",
  identity: {
    brand: suggested("ByFPV"),
    model: suggested("TriBlade 5"),
    slug: suggested("byfpv-triblade-5"),
    description: suggested<string | null>("Hélice freestyle"),
    imageUrl: suggested<string | null>(null),
  },
  specifications: {
    diameter_inches: suggested(5),
    pitch_inches: suggested(3.1),
    blade_count: suggested(3),
    shaft_hole_mm: suggested(5),
    hub_thickness_mm: suggested(6.5),
    propeller_weight_grams: missing<number>(),
    material: suggested("polycarbonate"),
    mount_type: suggested("standard"),
  },
  price: {
    priceCents: null,
    source: "market-offer-not-global-price",
  },
  readiness: {
    status: "incomplete",
    missingFields: ["specifications.propeller_weight_grams"],
    fieldsRequiringHumanConfirmation: [
      "identity.brand",
      "specifications.diameter_inches",
    ],
    lowConfidenceFields: ["identity.model"],
    variantSensitiveFields: [],
    blockingIssues: ["Le poids de l'hélice doit être confirmé."],
    slugUniquenessCheckRequired: true,
  },
} satisfies PropellerProviderProductPublicationDraft;

const warning = {
  code: "missing-propeller-title-signal",
  severity: "warning",
  field: null,
  message: "Le titre ne contient pas de signal hélice clair.",
  evidence: ["Titre fournisseur"],
} as const;

const blocker = {
  code: "category-title-conflict",
  severity: "blocking",
  field: null,
  message: "Le titre semble décrire une autre catégorie.",
  evidence: ["Titre fournisseur"],
} as const;

function evaluation(
  canPublish = false,
): ProviderProductComponentPublicationEvaluationResultFor<"propeller"> {
  return {
    category: "propeller",
    draft,
    quality: {
      blockers: canPublish ? [] : [blocker],
      warnings: [warning],
      acknowledgedWarningCodes: canPublish ? [warning.code] : [],
      missingAcknowledgementCodes: canPublish ? [] : [warning.code],
      canPublish,
    },
  };
}

const previewState = {
  kind: "validated-preview",
  category: "propeller",
  parsedForm: {
    category: "propeller",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-product-propeller",
        overrides: {
          brand: "Marque saisie",
          model: "Modèle saisi",
          slug: "helice-saisie",
          description: "Description saisie",
          imageUrl: null,
          specifications: {
            diameter_inches: 5.1,
            pitch_inches: 3.2,
            blade_count: 3,
            shaft_hole_mm: 5,
            hub_thickness_mm: 6.6,
            propeller_weight_grams: 4.2,
            material: "pc",
            mount_type: "standard",
          },
        },
        acknowledgedQualityWarningCodes: [warning.code],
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
  formattedPrice: "12,50 €",
  affiliateHref: "https://affiliate.example/propeller",
  affiliateDisplayValue: "https://affiliate.example/propeller",
  availabilityLabel: "Disponible",
};

function render(
  state: ProviderProductComponentPublicationActionState = { kind: "idle" },
  initialEvaluation = evaluation(),
) {
  return renderToStaticMarkup(
    <ProviderProductPropellerPublicationForm
      action={action}
      initialState={state}
      initialEvaluation={initialEvaluation}
      marketOffer={marketOffer}
    />,
  );
}

function visibleText(html: string) {
  return html
    .replace(/<textarea[^>]*>.*?<\/textarea>/g, "")
    .replace(/<input[^>]*>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

describe("ProviderProductPropellerPublicationForm contract", () => {
  it("does not expose category as a client-controlled field", () => {
    expect(render()).not.toMatch(/name="category"/);
  });

  it("does not expose providerProductId as a client-controlled field", () => {
    expect(render()).not.toMatch(/name="providerProductId"/);
  });

  it("renders the five exact common field names", () => {
    const html = render();

    for (const name of ["brand", "model", "slug", "description", "imageUrl"]) {
      expect(html).toContain(`name="${name}"`);
    }
  });

  it("renders the eight exact propeller specification names", () => {
    const html = render();

    for (const name of [
      "diameter_inches",
      "pitch_inches",
      "blade_count",
      "shaft_hole_mm",
      "hub_thickness_mm",
      "propeller_weight_grams",
      "material",
      "mount_type",
    ]) {
      expect(html).toContain(`name="${name}"`);
    }
  });

  it("keeps every propeller field scalar with no repeated serialization", () => {
    const html = render();

    for (const name of [
      "diameter_inches",
      "pitch_inches",
      "blade_count",
      "shaft_hole_mm",
      "hub_thickness_mm",
      "propeller_weight_grams",
      "material",
      "mount_type",
    ]) {
      expect(html.match(new RegExp(`name="${name}"`, "g"))).toHaveLength(1);
    }
  });

  it("prefills scan suggestions while requiring an explicit preview", () => {
    const html = render();

    expect(visibleText(html)).toContain("Suggestion : ByFPV");
    expect(html).toContain('name="brand" value="ByFPV"');
    expect(visibleText(html)).toContain(
      "Prérempli par le scan — à vérifier",
    );
    expect(html).toContain('value="preview"');
  });

  it("restores values submitted in a successful preview", () => {
    const values = createPropellerPublicationFormValues(previewState);

    expect(values.brand).toBe("Marque saisie");
    expect(values.diameter_inches).toBe("5.1");
    expect(values.material).toBe("pc");
  });

  it("uses the exact preview intent", () => {
    expect(render()).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="preview")/,
    );
  });

  it("uses the exact publish intent", () => {
    expect(render()).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")/,
    );
  });

  it("uses confirmPublication=on", () => {
    expect(render()).toMatch(
      /<input(?=[^>]*name="confirmPublication")(?=[^>]*value="on")/,
    );
  });

  it("leaves publication confirmation unchecked by default", () => {
    expect(render()).not.toMatch(
      /<input(?=[^>]*name="confirmPublication")(?=[^>]*checked)/,
    );
  });

  it("integrates the generic publication feedback", () => {
    expect(visibleText(render(previewState))).toContain("Formulaire validé");
  });
});

describe("ProviderProductPropellerPublicationForm readiness and quality", () => {
  it("displays the historical readiness status", () => {
    expect(visibleText(render())).toContain("Brouillon incomplet");
  });

  it("displays missing fields with readable labels", () => {
    const text = visibleText(render());

    expect(text).toContain("Champs manquants");
    expect(text).toContain("Poids hélice");
  });

  it("displays fields requiring human confirmation", () => {
    const text = visibleText(render());

    expect(text).toContain("Confirmations humaines requises");
    expect(text).toContain("Marque");
    expect(text).toContain("Diamètre");
  });

  it("displays quality blockers", () => {
    expect(visibleText(render())).toContain(
      "Le titre semble décrire une autre catégorie.",
    );
  });

  it("displays quality warnings", () => {
    expect(visibleText(render())).toContain(
      "Le titre ne contient pas de signal hélice clair.",
    );
  });

  it("submits the exact historical acknowledgement code", () => {
    expect(render()).toMatch(
      /<input(?=[^>]*name="qualityWarningAcknowledgement")(?=[^>]*value="missing-propeller-title-signal")/,
    );
  });

  it("does not create or expose a propeller fingerprint", () => {
    expect(render()).not.toContain("fingerprint");
  });

  it("keeps a submitted acknowledgement checked after preview", () => {
    expect(render(previewState)).toMatch(
      /<input(?=[^>]*name="qualityWarningAcknowledgement")(?=[^>]*checked)/,
    );
  });

  it("disables publication according to historical canPublish", () => {
    const publishableInitialButton = render(
      { kind: "idle" },
      evaluation(true),
    ).match(
      /<button[^>]*value="publish"[^>]*>/,
    )?.[0];
    const blockedPreviewState = {
      ...previewState,
      evaluation: evaluation(false),
    } satisfies ProviderProductComponentPublicationActionState;
    const blockedPreviewButton = render(blockedPreviewState).match(
      /<button[^>]*value="publish"[^>]*>/,
    )?.[0];
    const enabledButton = render(previewState).match(
      /<button[^>]*value="publish"[^>]*>/,
    )?.[0];
    const errorState = {
      kind: "error",
      category: "propeller",
      code: "publication-failed",
      message: "Publication impossible.",
      issues: [],
    } satisfies ProviderProductComponentPublicationActionState;
    const remembered = {
      evaluation: previewState.evaluation,
      parsedForm: previewState.parsedForm,
    } satisfies LastSuccessfulPropellerPublicationPreview;

    expect(publishableInitialButton).toContain('disabled=""');
    expect(blockedPreviewButton).toContain('disabled=""');
    expect(enabledButton).not.toContain('disabled=""');
    expect(
      hasValidatedPropellerPublicationPreview({
        state: errorState,
        lastSuccessfulPreview: remembered,
      }) && remembered.evaluation.quality.canPublish,
    ).toBe(true);
    expect(
      hasValidatedPropellerPublicationPreview({
        state: errorState,
        lastSuccessfulPreview: null,
      }),
    ).toBe(false);
    expect(
      hasValidatedPropellerPublicationPreview({
        state: previewState,
        lastSuccessfulPreview: null,
      }),
    ).toBe(true);
  });

  it("preserves the latest successful preview after an error", () => {
    const remembered = {
      evaluation: previewState.evaluation,
      parsedForm: previewState.parsedForm,
    } satisfies LastSuccessfulPropellerPublicationPreview;
    const errorState = {
      kind: "error",
      category: "propeller",
      code: "publication-failed",
      message: "Publication impossible.",
      issues: [],
    } satisfies ProviderProductComponentPublicationActionState;
    const displayed = resolvePropellerPublicationDisplayedPreview({
      state: errorState,
      lastSuccessfulPreview: remembered,
      initialEvaluation: evaluation(),
    });
    const current = resolvePropellerPublicationDisplayedPreview({
      state: previewState,
      lastSuccessfulPreview: {
        evaluation: evaluation(),
        parsedForm: previewState.parsedForm,
      },
      initialEvaluation: evaluation(),
    });

    expect(displayed.evaluation).toBe(remembered.evaluation);
    expect(displayed.parsedForm).toBe(remembered.parsedForm);
    expect(current.evaluation).toBe(previewState.evaluation);
    expect(current.parsedForm).toBe(previewState.parsedForm);
  });
});
