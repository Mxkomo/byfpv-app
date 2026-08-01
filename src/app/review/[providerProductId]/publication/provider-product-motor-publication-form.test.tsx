// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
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
  isMotorTechnicalReferenceConfirmed,
  motorIdentityFieldInvalidatesConfirmation,
  motorPublicationActionInvalidatesTechnicalConfirmation,
  motorPublicationConfirmationStateFromPreview,
  type LastSuccessfulMotorPublicationPreview,
  ProviderProductMotorPublicationForm,
  resolveMotorPublicationDisplayedPreview,
} from "./provider-product-motor-publication-form";

function enableReactActEnvironment() {
  (
    globalThis as typeof globalThis & {
      IS_REACT_ACT_ENVIRONMENT?: boolean;
    }
  ).IS_REACT_ACT_ENVIRONMENT = true;
}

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
    technicalReference: {
      structuredSourceRevision: 4,
      variantResolutionKey: "motor:2207:1750:6",
    },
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
  technicalReference: evaluation(true).technicalReference,
  humanConfirmations: {
    identity: true,
    specifications: true,
  },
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
  it.each([
    { identity: true, specifications: false },
    { identity: false, specifications: true },
    { identity: true, specifications: true },
    { identity: false, specifications: false },
  ])(
    "keeps server-validated confirmations visible after an interactive preview: %o",
    async (submittedConfirmations) => {
    enableReactActEnvironment();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const interactiveAction = async (
      _state: ProviderProductComponentPublicationActionState,
      formData: FormData,
    ): Promise<ProviderProductComponentPublicationActionState> => ({
      ...previewState,
      humanConfirmations: {
        identity: formData.get("confirmIdentity") === "on",
        specifications: formData.get("confirmSpecifications") === "on",
      },
    });

    await act(async () => {
      root.render(
        <ProviderProductMotorPublicationForm
          action={interactiveAction}
          initialState={{ kind: "idle" }}
          initialEvaluation={evaluation()}
          marketOffer={marketOffer}
          structuredSourceRevision={4}
          variantResolutionKey="motor:2207:1750:6"
        />,
      );
    });
    const identity = container.querySelector<HTMLInputElement>(
      'input[name="confirmIdentity"]',
    );
    const form = container.querySelector("form");
    const previewButton = container.querySelector<HTMLButtonElement>(
      'button[value="preview"]',
    );
    expect(identity).not.toBeNull();
    expect(form).not.toBeNull();
    expect(previewButton).not.toBeNull();

    await act(async () => {
      if (submittedConfirmations.identity) {
        identity?.click();
      }
      if (submittedConfirmations.specifications) {
        container
          .querySelector<HTMLInputElement>(
            'input[name="confirmSpecifications"]',
          )
          ?.click();
      }
    });

    await act(async () => {
      form?.requestSubmit(previewButton ?? undefined);
    });

    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="confirmIdentity"]',
      ),
    ).toBe(identity);
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="confirmIdentity"]',
      )?.checked,
    ).toBe(submittedConfirmations.identity);
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="confirmSpecifications"]',
      )?.checked,
    ).toBe(submittedConfirmations.specifications);

    const reboundAction = async (
      state: ProviderProductComponentPublicationActionState,
    ) => state;
    await act(async () => {
      root.render(
        <ProviderProductMotorPublicationForm
          action={reboundAction}
          initialState={{ kind: "idle" }}
          initialEvaluation={evaluation()}
          marketOffer={marketOffer}
          structuredSourceRevision={4}
          variantResolutionKey="motor:2207:1750:6"
        />,
      );
    });
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="confirmIdentity"]',
      )?.checked,
    ).toBe(submittedConfirmations.identity);
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="confirmSpecifications"]',
      )?.checked,
    ).toBe(submittedConfirmations.specifications);

    await act(async () => root.unmount());
    container.remove();
    },
  );

  it("keeps a post-preview identity edit authoritative until another preview", async () => {
    enableReactActEnvironment();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const interactiveAction = async (
      _state: ProviderProductComponentPublicationActionState,
      formData: FormData,
    ): Promise<ProviderProductComponentPublicationActionState> => ({
      ...previewState,
      humanConfirmations: {
        identity: formData.get("confirmIdentity") === "on",
        specifications: false,
      },
    });

    await act(async () => {
      root.render(
        <ProviderProductMotorPublicationForm
          action={interactiveAction}
          initialState={{ kind: "idle" }}
          initialEvaluation={evaluation()}
          marketOffer={marketOffer}
        />,
      );
    });
    const form = container.querySelector("form");
    const previewButton = container.querySelector<HTMLButtonElement>(
      'button[value="preview"]',
    );
    await act(async () => {
      container
        .querySelector<HTMLInputElement>('input[name="confirmIdentity"]')
        ?.click();
      form?.requestSubmit(previewButton ?? undefined);
    });
    expect(
      container.querySelector<HTMLInputElement>('input[name="confirmIdentity"]')
        ?.checked,
    ).toBe(true);

    const model = container.querySelector<HTMLInputElement>('input[name="model"]');
    await act(async () => {
      if (model) {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set?.call(model, "XING2 2207 1750KV modifié");
        model.dispatchEvent(new InputEvent("input", { bubbles: true }));
      }
    });
    expect(
      container.querySelector<HTMLInputElement>('input[name="confirmIdentity"]')
        ?.checked,
    ).toBe(false);

    await act(async () => root.unmount());
    container.remove();
  });

  it("realigns the visible identity with the exact form validated by the server", async () => {
    enableReactActEnvironment();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const validatedSlug = "iflight-xing2-2207-1750kv";
    const interactiveAction = async (): Promise<
      ProviderProductComponentPublicationActionState
    > => ({
      ...previewState,
      parsedForm: {
        ...previewState.parsedForm,
        executionArguments: {
          input: {
            ...previewState.parsedForm.executionArguments.input,
            overrides: {
              ...previewState.parsedForm.executionArguments.input.overrides,
              brand: "iFlight",
              model: "XING2 2207 1750KV",
              slug: validatedSlug,
            },
          },
        },
      },
    });

    await act(async () => {
      root.render(
        <ProviderProductMotorPublicationForm
          action={interactiveAction}
          initialState={{ kind: "idle" }}
          initialEvaluation={evaluation()}
          marketOffer={marketOffer}
          structuredSourceRevision={4}
          variantResolutionKey="motor:2207:1750:6"
        />,
      );
    });

    const slug = container.querySelector<HTMLInputElement>('input[name="slug"]');
    expect(slug?.value).not.toBe(validatedSlug);

    await act(async () => {
      container.querySelector("form")?.requestSubmit(
        container.querySelector<HTMLButtonElement>('button[value="preview"]') ??
          undefined,
      );
    });

    expect(
      container.querySelector<HTMLInputElement>('input[name="brand"]')?.value,
    ).toBe("iFlight");
    expect(
      container.querySelector<HTMLInputElement>('input[name="model"]')?.value,
    ).toBe("XING2 2207 1750KV");
    expect(
      container.querySelector<HTMLInputElement>('input[name="slug"]')?.value,
    ).toBe(validatedSlug);

    await act(async () => root.unmount());
    container.remove();
  });

  it("clears technical confirmation after a stale-reference server error", async () => {
    enableReactActEnvironment();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    let submissionCount = 0;
    const staleAction = async (): Promise<ProviderProductComponentPublicationActionState> => {
      submissionCount += 1;
      if (submissionCount === 1) {
        return {
          kind: "error",
          category: "motor",
          code: "publication-failed",
          message:
            "La source structurée ou la variante a changé depuis son affichage. Recalculez la preview.",
          issues: [],
        };
      }

      return {
        ...previewState,
        evaluation: {
          ...previewState.evaluation,
          technicalReference: {
            structuredSourceRevision: 5,
            variantResolutionKey: "variant-B",
          },
        },
        technicalReference: {
          structuredSourceRevision: 5,
          variantResolutionKey: "variant-B",
        },
        humanConfirmations: { identity: false, specifications: false },
      };
    };

    await act(async () => {
      root.render(
        <ProviderProductMotorPublicationForm
          action={staleAction}
          initialState={{
            ...previewState,
            humanConfirmations: { identity: false, specifications: true },
          }}
          initialEvaluation={evaluation()}
          marketOffer={marketOffer}
        />,
      );
    });
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="confirmSpecifications"]',
      )?.checked,
    ).toBe(true);

    await act(async () => {
      container.querySelector("form")?.requestSubmit(
        container.querySelector<HTMLButtonElement>('button[value="preview"]') ??
          undefined,
      );
    });
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="confirmSpecifications"]',
      )?.checked,
    ).toBe(false);

    await act(async () => {
      container.querySelector("form")?.requestSubmit(
        container.querySelector<HTMLButtonElement>('button[value="preview"]') ??
          undefined,
      );
    });
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="structuredSourceRevision"]',
      )?.value,
    ).toBe("5");
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="variantResolutionKey"]',
      )?.value,
    ).toBe("variant-B");
    expect(
      container.querySelector<HTMLInputElement>(
        'input[name="confirmSpecifications"]',
      )?.checked,
    ).toBe(false);

    await act(async () => root.unmount());
    container.remove();
  });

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

  it("renders identity and technical confirmations unchecked by default", () => {
    const html = render();
    for (const name of ["confirmIdentity", "confirmSpecifications"]) {
      const control = html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`))?.[0] ?? "";
      expect(control).toContain('value="on"');
      expect(control).not.toContain("checked");
    }
  });

  it.each([
    { identity: true, specifications: false },
    { identity: false, specifications: true },
    { identity: true, specifications: true },
    { identity: false, specifications: false },
  ])(
    "renders the confirmations validated by the latest server preview: %o",
    (humanConfirmations) => {
      const state = {
        ...previewState,
        humanConfirmations,
      } satisfies ProviderProductComponentPublicationActionState;
      const html = render(state);
      const identity =
        html.match(/<input[^>]*name="confirmIdentity"[^>]*>/)?.[0] ?? "";
      const specifications =
        html.match(/<input[^>]*name="confirmSpecifications"[^>]*>/)?.[0] ?? "";

      expect(identity.includes("checked")).toBe(humanConfirmations.identity);
      expect(specifications.includes("checked")).toBe(
        humanConfirmations.specifications,
      );
    },
  );

  it("derives controlled checkbox state only from a successful server preview", () => {
    const identityOnly = {
      evaluation: previewState.evaluation,
      parsedForm: previewState.parsedForm,
      technicalReference: previewState.technicalReference,
      humanConfirmations: { identity: true, specifications: false },
    } satisfies LastSuccessfulMotorPublicationPreview;
    const specificationsOnly = {
      ...identityOnly,
      humanConfirmations: { identity: false, specifications: true },
    } satisfies LastSuccessfulMotorPublicationPreview;

    expect(motorPublicationConfirmationStateFromPreview(identityOnly)).toEqual({
      confirmIdentity: true,
      confirmedTechnicalReference: null,
    });
    expect(
      motorPublicationConfirmationStateFromPreview(specificationsOnly),
    ).toEqual({
      confirmIdentity: false,
      confirmedTechnicalReference: previewState.technicalReference,
    });
  });

  it("invalidates identity confirmation when a confirmed identity field changes", () => {
    expect(motorIdentityFieldInvalidatesConfirmation("brand")).toBe(true);
    expect(motorIdentityFieldInvalidatesConfirmation("model")).toBe(true);
    expect(motorIdentityFieldInvalidatesConfirmation("slug")).toBe(true);
    expect(motorIdentityFieldInvalidatesConfirmation("description")).toBe(true);
    expect(motorIdentityFieldInvalidatesConfirmation("imageUrl")).toBe(true);

  });

  it("invalidates technical confirmation when revision or variant changes", () => {
    const confirmed = {
      structuredSourceRevision: 4,
      variantResolutionKey: "variant-A",
    };

    expect(
      isMotorTechnicalReferenceConfirmed({ confirmed, active: confirmed }),
    ).toBe(true);
    expect(
      isMotorTechnicalReferenceConfirmed({
        confirmed,
        active: { ...confirmed, structuredSourceRevision: 5 },
      }),
    ).toBe(false);
    expect(
      isMotorTechnicalReferenceConfirmed({
        confirmed,
        active: { ...confirmed, variantResolutionKey: "variant-B" },
      }),
    ).toBe(false);
  });

  it("keeps technical confirmation cleared after a stale-reference error", () => {
    expect(
      motorPublicationActionInvalidatesTechnicalConfirmation({
        kind: "error",
        category: "motor",
        code: "publication-failed",
        message:
          "La source structurée ou la variante a changé depuis son affichage. Recalculez la preview.",
        issues: [],
      }),
    ).toBe(true);
    expect(
      motorPublicationActionInvalidatesTechnicalConfirmation({
        kind: "error",
        category: "motor",
        code: "publication-failed",
        message: "Publication impossible.",
        issues: [],
      }),
    ).toBe(false);
  });

  it("binds technical confirmation to the displayed revision and variant", () => {
    const html = renderToStaticMarkup(
      <ProviderProductMotorPublicationForm
        action={action}
        initialState={{ kind: "idle" }}
        initialEvaluation={evaluation()}
        marketOffer={marketOffer}
        structuredSourceRevision={4}
        variantResolutionKey="motor:2207:1750:6"
      />,
    );

    expect(html).toContain('name="structuredSourceRevision" value="4"');
    expect(html).toContain(
      'name="variantResolutionKey" value="motor:2207:1750:6"',
    );
  });

  it("uses the latest successful preview technical reference in hidden fields", () => {
    const refreshedPreview = {
      ...previewState,
      evaluation: {
        ...previewState.evaluation,
        technicalReference: {
          structuredSourceRevision: 5,
          variantResolutionKey: "variant-B",
        },
      },
      structuredSourceRevision: 5,
      technicalReference: {
        structuredSourceRevision: 5,
        variantResolutionKey: "variant-B",
      },
      humanConfirmations: {
        identity: false,
        specifications: false,
      },
    } satisfies ProviderProductComponentPublicationActionState;
    const html = renderToStaticMarkup(
      <ProviderProductMotorPublicationForm
        action={action}
        initialState={refreshedPreview}
        initialEvaluation={evaluation()}
        marketOffer={marketOffer}
        structuredSourceRevision={4}
        variantResolutionKey="variant-A"
      />,
    );

    expect(html).toContain('name="structuredSourceRevision" value="5"');
    expect(html).toContain('name="variantResolutionKey" value="variant-B"');
    expect(html).not.toContain('name="variantResolutionKey" value="variant-A"');
    expect(
      html.match(/<input[^>]*name="confirmSpecifications"[^>]*>/)?.[0],
    ).not.toContain("checked");
  });

  it("gives all human confirmation checkboxes a visible focus treatment", () => {
    const html = render();

    for (const name of [
      "confirmIdentity",
      "confirmSpecifications",
      "confirmPublication",
    ]) {
      const control =
        html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`))?.[0] ?? "";
      expect(control).toContain("focus-visible:ring-2");
      expect(control).toContain("--byfpv-accent");
    }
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
      technicalReference: previewState.technicalReference,
      humanConfirmations: previewState.humanConfirmations,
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
