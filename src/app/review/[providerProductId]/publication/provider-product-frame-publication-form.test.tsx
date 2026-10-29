import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  FramePublicationQualityAssessment,
  FramePublicationQualityBlocker,
  FramePublicationQualityWarning,
} from "@/server/frame-publication-quality";
import type {
  ProviderProductComponentPublicationActionState,
} from "@/server/provider-product-component-publication-action";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
} from "@/server/provider-product-component-publication-evaluation";
import type {
  DraftField,
  FrameProviderProductPublicationDraft,
} from "@/server/provider-publication-readiness";
import {
  appendFramePublicationRepeatedValue,
  createFramePublicationFormValues,
  createFrameQualityAcknowledgementValue,
  hasValidatedFramePublicationPreview,
  ProviderProductFramePublicationForm,
  removeFramePublicationRepeatedValue,
  resolveFramePublicationDisplayedPreview,
  updateFramePublicationRepeatedValue,
} from "./provider-product-frame-publication-form";

const fingerprint = `frame-quality-v1:${"a".repeat(64)}`;
const staleFingerprint = `frame-quality-v1:${"b".repeat(64)}`;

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
  providerProductId: "provider-product-frame",
  category: "frame",
  reviewedCategory: "frame",
  identity: {
    brand: suggested("ByFPV"),
    model: suggested("Falcon 5"),
    slug: suggested("byfpv-falcon-5"),
    description: suggested<string | null>("Frame freestyle"),
    imageUrl: suggested<string | null>("https://example.test/frame.jpg"),
  },
  specifications: {
    wheelbase_mm: suggested(225),
    max_prop_size_inches: suggested(5),
    motor_mount_patterns_mm: suggested(["16x16", "19x19"]),
    stack_mount_patterns_mm: suggested(["20x20", "30.5x30.5"]),
    camera_widths_mm: suggested([19, 20]),
    frame_weight_grams: missing<number>(),
    frame_format: suggested("freestyle-x"),
    digital_vtx_mount_patterns_mm: { status: "confirmed", source: "human", value: null },
    duct_diameter_mm: { status: "confirmed", source: "human", value: null },
    frame_class: { status: "confirmed", source: "human", value: null },
  },
  price: {
    priceCents: null,
    source: "market-offer-not-global-price",
  },
  readiness: {
    status: "incomplete",
    missingFields: ["specifications.frame_weight_grams"],
    fieldsRequiringHumanConfirmation: [
      "identity.brand",
      "specifications.wheelbase_mm",
    ],
    lowConfidenceFields: ["identity.model"],
    variantSensitiveFields: ["specifications.camera_widths_mm"],
    blockingIssues: ["Le poids de la frame doit être confirmé."],
    slugUniquenessCheckRequired: true,
  },
} satisfies FrameProviderProductPublicationDraft;

const warning = {
  code: "classification-unknown",
  severity: "warning",
  message: "La classification frame doit être confirmée.",
  fields: ["classification"],
  details: {},
  fingerprint,
} satisfies FramePublicationQualityWarning;

const blocker = {
  code: "invalid-ready-draft",
  severity: "blocking",
  message: "Le brouillon prêt reste invalide.",
  fields: ["specifications.frame_weight_grams"],
  details: {},
  fingerprint: null,
} satisfies FramePublicationQualityBlocker;

function quality(
  overrides: Partial<FramePublicationQualityAssessment> = {},
): FramePublicationQualityAssessment {
  return {
    blockers: [blocker],
    warnings: [warning],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [warning],
    staleAcknowledgements: [
      {
        code: "missing-frame-title-signal",
        fingerprint: staleFingerprint,
      },
    ],
    canProceedToPublicationValidation: false,
    ...overrides,
  };
}

function evaluation(
  qualityAssessment = quality(),
): ProviderProductComponentPublicationEvaluationResultFor<"frame"> {
  return {
    category: "frame",
    draft,
    quality: qualityAssessment,
  };
}

const previewState = {
  kind: "validated-preview",
  category: "frame",
  parsedForm: {
    category: "frame",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-product-frame",
        overrides: {
          brand: "Marque saisie",
          model: "Modèle saisi",
          slug: "frame-saisie",
          description: "Description saisie",
          imageUrl: null,
          specifications: {
            wheelbase_mm: 226,
            max_prop_size_inches: 5.1,
            motor_mount_patterns_mm: ["16x16", "19x19"],
            stack_mount_patterns_mm: ["20x20"],
            camera_widths_mm: [19, 20],
            frame_weight_grams: 121,
            frame_format: "deadcat",
            digital_vtx_mount_patterns_mm: null,
          },
        },
        acknowledgedQualityWarnings: [
          { code: warning.code, fingerprint: warning.fingerprint },
        ],
      },
    },
  },
  evaluation: evaluation(
    quality({
      blockers: [],
      acknowledgedWarnings: [warning],
      unacknowledgedWarnings: [],
      staleAcknowledgements: [],
      canProceedToPublicationValidation: true,
    }),
  ),
} satisfies ProviderProductComponentPublicationActionState;

const action = async (
  state: ProviderProductComponentPublicationActionState,
) => state;
const marketOffer = {
  marketLabel: "France (FR)",
  scope: "listing" as const,
  formattedPrice: "24,90 €",
  affiliateHref: "https://affiliate.example/frame",
  affiliateDisplayValue: "https://affiliate.example/frame",
  availabilityLabel: "Disponible",
};

function render(
  state: ProviderProductComponentPublicationActionState = { kind: "idle" },
  initialEvaluation = evaluation(),
) {
  return renderToStaticMarkup(
    <ProviderProductFramePublicationForm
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

describe("ProviderProductFramePublicationForm contract", () => {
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

  it("renders the seven exact frame specification names", () => {
    const html = render();

    for (const name of [
      "wheelbase_mm",
      "max_prop_size_inches",
      "motor_mount_patterns_mm",
      "stack_mount_patterns_mm",
      "camera_widths_mm",
      "frame_weight_grams",
      "frame_format",
    ]) {
      expect(html).toContain(`name="${name}"`);
    }
  });

  it("renders repeated motor mount inputs with the parser field name", () => {
    const html = render(previewState);

    expect(html.match(/name="motor_mount_patterns_mm"/g)).toHaveLength(2);
  });

  it("renders repeated stack mount inputs with the parser field name", () => {
    const html = render(previewState);

    expect(html.match(/name="stack_mount_patterns_mm"/g)).toHaveLength(1);
  });

  it("renders repeated camera width inputs with the parser field name", () => {
    const html = render(previewState);

    expect(html.match(/name="camera_widths_mm"/g)).toHaveLength(2);
  });

  it("adds an empty repeated input through the production state helper", () => {
    const values = createFramePublicationFormValues({ kind: "idle" }).repeated;
    const next = appendFramePublicationRepeatedValue(
      values,
      "motor_mount_patterns_mm",
    );

    expect(next.motor_mount_patterns_mm).toEqual(["", ""]);
    expect(render()).toContain("Données techniques publiées");
    expect(render()).not.toContain("Ajouter une valeur");
  });

  it("removes a repeated input while preserving at least one row", () => {
    const values = appendFramePublicationRepeatedValue(
      createFramePublicationFormValues({ kind: "idle" }).repeated,
      "camera_widths_mm",
    );
    const once = removeFramePublicationRepeatedValue(
      values,
      "camera_widths_mm",
      0,
    );
    const minimum = removeFramePublicationRepeatedValue(
      once,
      "camera_widths_mm",
      0,
    );

    expect(once.camera_widths_mm).toEqual([""]);
    expect(minimum).toBe(once);
  });

  it("restores scalar and repeated values from a frame preview", () => {
    const values = createFramePublicationFormValues(previewState);

    expect(values.scalar.brand).toBe("Marque saisie");
    expect(values.scalar.wheelbase_mm).toBe("226");
    expect(values.repeated.motor_mount_patterns_mm).toEqual([
      "16x16",
      "19x19",
    ]);
    expect(
      updateFramePublicationRepeatedValue(
        values.repeated,
        "camera_widths_mm",
        1,
        "21",
      ).camera_widths_mm,
    ).toEqual(["19", "21"]);
  });

  it("prefills scan suggestions while keeping their verification status", () => {
    const html = render();

    expect(visibleText(html)).toContain("Suggestion : ByFPV");
    expect(html).toContain('name="brand" value="ByFPV"');
    expect(visibleText(html)).toContain(
      "Prérempli par le scan — à vérifier",
    );
    expect(html).toContain('value="preview"');
  });

  it("uses the exact preview submitter intent", () => {
    expect(render()).toMatch(
      /<button(?=[^>]*type="submit")(?=[^>]*name="intent")(?=[^>]*value="preview")/,
    );
  });

  it("uses the exact publish submitter intent", () => {
    expect(render()).toMatch(
      /<button(?=[^>]*type="submit")(?=[^>]*name="intent")(?=[^>]*value="publish")/,
    );
  });

  it("uses confirmPublication=on without automatic confirmation", () => {
    const html = render();

    expect(html).toMatch(
      /<input(?=[^>]*name="confirmPublication")(?=[^>]*type="checkbox")(?=[^>]*value="on")/,
    );
    expect(html).not.toMatch(
      /<input(?=[^>]*name="confirmPublication")(?=[^>]*checked)/,
    );
  });

  it("displays the exact readiness status", () => {
    expect(visibleText(render())).toContain("Brouillon incomplet");
  });

  it("displays missing fields with user-facing labels", () => {
    const text = visibleText(render());

    expect(text).toContain("Champs manquants");
    expect(text).toContain("Poids de la frame");
  });

  it("displays fields requiring human confirmation", () => {
    const text = visibleText(render());

    expect(text).toContain("Confirmations humaines requises");
    expect(text).toContain("Marque");
    expect(text).toContain("Empattement");
  });

  it("displays quality blockers", () => {
    expect(visibleText(render())).toContain(
      "Le brouillon prêt reste invalide.",
    );
  });

  it("displays quality warnings", () => {
    expect(visibleText(render())).toContain(
      "La classification frame doit être confirmée.",
    );
  });

  it("does not display warning fingerprints as visible text", () => {
    expect(visibleText(render())).not.toContain(fingerprint);
    expect(visibleText(render())).not.toContain(staleFingerprint);
  });

  it("encodes the exact acknowledgement JSON expected by the parser", () => {
    const expected = createFrameQualityAcknowledgementValue(warning)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;");

    expect(render()).toContain(`value="${expected}"`);
  });

  it("keeps an acknowledgement from parsedForm checked after preview", () => {
    const html = render(previewState);

    expect(html).toMatch(
      /name="qualityWarningAcknowledgement"[^>]*checked/,
    );
  });

  it("renders stale acknowledgements without their technical payload", () => {
    const text = visibleText(render());

    expect(text).toContain(
      "Le titre ne contient pas de signal frame clair.",
    );
    expect(text).not.toContain(staleFingerprint);
  });

  it("disables publication according to the exact quality decision", () => {
    const initialEvaluation = evaluation();
    const publishableInitialEvaluation = previewState.evaluation;
    const errorState = {
      kind: "error",
      category: "frame",
      code: "invalid-form-data",
      message: "Formulaire invalide.",
      issues: [],
    } satisfies ProviderProductComponentPublicationActionState;
    const lastSuccessfulPreview = {
      evaluation: previewState.evaluation,
      parsedForm: previewState.parsedForm,
    };
    const afterError = resolveFramePublicationDisplayedPreview({
      state: errorState,
      lastSuccessfulPreview,
      initialEvaluation,
    });
    const withoutSuccessfulPreview =
      resolveFramePublicationDisplayedPreview({
        state: errorState,
        lastSuccessfulPreview: null,
        initialEvaluation,
      });
    const currentPreview = resolveFramePublicationDisplayedPreview({
      state: previewState,
      lastSuccessfulPreview: {
        evaluation: initialEvaluation,
        parsedForm: previewState.parsedForm,
      },
      initialEvaluation,
    });
    const beforePreviewHtml = render(
      { kind: "idle" },
      publishableInitialEvaluation,
    );
    const blockedPreviewState = {
      ...previewState,
      evaluation: initialEvaluation,
    } satisfies ProviderProductComponentPublicationActionState;
    const blockedPreviewHtml = render(blockedPreviewState);
    const readyHtml = render(previewState);
    const hasRememberedPreview = hasValidatedFramePublicationPreview({
      state: errorState,
      lastSuccessfulPreview,
    });
    const hasNoPreview = hasValidatedFramePublicationPreview({
      state: errorState,
      lastSuccessfulPreview: null,
    });
    const hasCurrentPreview = hasValidatedFramePublicationPreview({
      state: previewState,
      lastSuccessfulPreview: null,
    });

    expect(afterError.evaluation).toBe(previewState.evaluation);
    expect(afterError.parsedForm).toBe(previewState.parsedForm);
    expect(
      afterError.evaluation.quality.canProceedToPublicationValidation,
    ).toBe(true);
    expect(withoutSuccessfulPreview.evaluation).toBe(initialEvaluation);
    expect(withoutSuccessfulPreview.parsedForm).toBeNull();
    expect(currentPreview.evaluation).toBe(previewState.evaluation);
    expect(currentPreview.parsedForm).toBe(previewState.parsedForm);
    expect(hasRememberedPreview).toBe(true);
    expect(hasNoPreview).toBe(false);
    expect(hasCurrentPreview).toBe(true);
    expect(
      hasRememberedPreview &&
        afterError.evaluation.quality.canProceedToPublicationValidation,
    ).toBe(true);
    expect(beforePreviewHtml).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")(?=[^>]*\sdisabled="")/,
    );
    expect(blockedPreviewHtml).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")(?=[^>]*\sdisabled="")/,
    );
    expect(readyHtml).not.toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")(?=[^>]*\sdisabled="")/,
    );
  });

  it("keeps generic idle feedback hidden", () => {
    expect(render()).not.toContain("Formulaire validé");
  });

  it("keeps generic preview feedback visible", () => {
    const html = render(previewState);

    expect(html).toContain('role="status"');
    expect(html).toContain("Formulaire validé");
  });

  it("renders only the safe generic action error", () => {
    const html = render({
      kind: "error",
      category: "frame",
      code: "invalid-form-data",
      message: "Formulaire invalide.",
      issues: [
        {
          field: "slug",
          code: "invalid-value",
          message: "Valeur de formulaire invalide.",
        },
      ],
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain("Formulaire invalide.");
    expect(html).not.toContain("database-secret");
    expect(html).not.toContain("cause:");
  });

  it("renders generic publication success", () => {
    const html = render({
      kind: "published",
      category: "frame",
      result: {
        providerProductId: "provider-product-frame",
        publicComponentId: "component-frame",
        publicationId: "publication-frame",
        category: "frame",
        slug: "frame-publique",
        publicationStatus: "published",
        componentCatalogStatus: "active",
        acknowledgedWarningCodes: [],
        changed: true,
      },
    });

    expect(html).toContain("Publication enregistrée");
    expect(html).not.toContain('name="intent"');
  });

  it("keeps the historical public frame link after publication", () => {
    const html = render({
      kind: "published",
      category: "frame",
      result: {
        providerProductId: "provider-product-frame",
        publicComponentId: "component-frame",
        publicationId: "publication-frame",
        category: "frame",
        slug: "frame-publique",
        publicationStatus: "published",
        componentCatalogStatus: "active",
        acknowledgedWarningCodes: [],
        changed: true,
      },
    });

    expect(html).toContain(
      'href="/builder/components/frame/frame-publique"',
    );
  });

  it("keeps motor routed to its dedicated generic form and action", () => {
    const pageSource = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );

    expect(pageSource).toContain("ProviderProductMotorPublicationForm");
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationAction.bind",
    );
    expect(pageSource).toContain(
      "ProviderProductComponentPublicationWithdrawalForm",
    );
  });

  it("keeps propeller routed to its dedicated generic form and action", () => {
    const pageSource = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );

    expect(pageSource).toContain(
      "ProviderProductPropellerPublicationForm",
    );
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationAction.bind",
    );
  });

  it("keeps frame and motor category branches isolated from propeller", () => {
    const pageSource = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );
    const formSource = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-frame-publication-form.tsx",
      "utf8",
    );

    expect(pageSource).toContain('case "generic-motor":');
    expect(pageSource).toContain('case "generic-propeller":');
    expect(formSource).not.toContain("previewMotorPublicationDraftAction");
    expect(formSource).not.toContain("previewPropellerPublicationDraftAction");
  });
});
