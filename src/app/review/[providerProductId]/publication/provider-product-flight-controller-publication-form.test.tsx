import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ProviderProductMarketOfferPresentation } from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  FlightControllerPublicationQualityBlocker,
  FlightControllerPublicationQualityWarning,
} from "../../../../server/flight-controller-publication-quality";
import type { ProviderProductComponentPublicationActionState } from "../../../../server/provider-product-component-publication-action";
import type { ProviderProductComponentPublicationEvaluationResultFor } from "../../../../server/provider-product-component-publication-evaluation";
import type { ParsedProviderProductComponentPublicationFormFor } from "../../../../server/provider-product-component-publication-form";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../../../../server/product-spec-extraction/product-spec-extractor";
import { prepareFlightControllerPublicationDraft } from "../../../../server/provider-publication-readiness";
import {
  createFlightControllerPublicationFormValues,
  createFlightControllerQualityAcknowledgementValue,
  executeFlightControllerPublicationAction,
  hasValidatedFlightControllerPublicationPreview,
  ProviderProductFlightControllerPublicationForm,
  reconcileFlightControllerPublicationFormControlState,
  resolveFlightControllerPublicationDisplayedPreview,
  updateFlightControllerBooleanFormControlState,
  type LastSuccessfulFlightControllerPublicationPreview,
} from "./provider-product-flight-controller-publication-form";

const fingerprint = `flight-controller-quality-v1:${"a".repeat(64)}`;
const staleFingerprint = `flight-controller-quality-v1:${"b".repeat(64)}`;
const warning = {
  code: "classification-unknown",
  severity: "warning",
  message: "La classification du contrôleur de vol doit être confirmée.",
  fields: [],
  details: {},
  fingerprint,
} satisfies FlightControllerPublicationQualityWarning;
const blocker = {
  code: "draft-not-ready",
  severity: "blocking",
  message: "Le brouillon doit être complété.",
  fields: ["specifications.controller_type"],
  details: {},
  fingerprint: null,
} satisfies FlightControllerPublicationQualityBlocker;

function extracted<T>(value: T, evidence: string) {
  return { value, confidence: "high" as const, evidence };
}

const initialDraft = prepareFlightControllerPublicationDraft({
  providerProduct: {
    providerProductId: "provider-fc",
    reviewStatus: "approved",
    reviewedCategory: "flight-controller",
    title: "SpeedyBee F405 V4 Flight Controller",
    imageUrl: "https://example.test/fc.jpg",
  },
  extraction: {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "flight-controller",
    specifications: {
      mcu: extracted("F405", "F405"),
      gyro: extracted("BMI270", "BMI270 gyro"),
      mountingPatternMm: extracted(
        { widthMm: 30.5, heightMm: 30.5 },
        "30.5 x 30.5 mm",
      ),
      inputCellMin: extracted(3, "3-6S"),
      inputCellMax: extracted(6, "3-6S"),
    },
  },
});

const initialEvaluation = {
  category: "flight-controller",
  draft: initialDraft,
  quality: {
    blockers: [blocker],
    warnings: [warning],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [warning],
    staleAcknowledgements: [
      { code: "classification-unknown", fingerprint: staleFingerprint },
    ],
    canProceedToPublicationValidation: false,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;

const parsedForm = {
  category: "flight-controller",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-fc",
      overrides: {
        brand: "SpeedyBee",
        model: "F405 V4",
        slug: "speedybee-f405-v4",
        description: "Contrôleur de vol FPV",
        imageUrl: "https://example.test/preview-fc.jpg",
        specifications: {
          controller_type: "standalone",
          mcu: "STM32F405",
          gyro: "BMI270",
          uart_count: 5,
          motor_output_count: 8,
          min_battery_cells: 3,
          max_battery_cells: 6,
          mount_pattern_mm: "30.5x30.5",
          firmware: "Betaflight",
          has_osd: false,
          blackbox_storage_mb: 16,
          has_barometer: false,
          fc_weight_grams: 8.2,
        },
      },
      acknowledgedQualityWarnings: [
        { code: warning.code, fingerprint: warning.fingerprint },
      ],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"flight-controller">;

const readyDraft = prepareFlightControllerPublicationDraft({
  providerProduct: {
    providerProductId: "provider-fc",
    reviewStatus: "approved",
    reviewedCategory: "flight-controller",
    title: "SpeedyBee F405 V4 Flight Controller",
    imageUrl: null,
  },
  extraction: null,
  overrides: parsedForm.executionArguments.input.overrides,
});
const previewEvaluation = {
  category: "flight-controller",
  draft: readyDraft,
  quality: {
    blockers: [],
    warnings: [warning],
    acknowledgedWarnings: [warning],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;
const previewState = {
  kind: "validated-preview",
  category: "flight-controller",
  parsedForm,
  evaluation: previewEvaluation,
} satisfies ProviderProductComponentPublicationActionState;

function previewStateWithBooleans(
  hasOsd: boolean,
  hasBarometer: boolean,
) {
  const nextParsedForm = {
    ...parsedForm,
    executionArguments: {
      input: {
        ...parsedForm.executionArguments.input,
        overrides: {
          ...parsedForm.executionArguments.input.overrides,
          specifications: {
            ...parsedForm.executionArguments.input.overrides.specifications,
            has_osd: hasOsd,
            has_barometer: hasBarometer,
          },
        },
      },
    },
  } satisfies ParsedProviderProductComponentPublicationFormFor<"flight-controller">;

  return {
    ...previewState,
    parsedForm: nextParsedForm,
  } satisfies ProviderProductComponentPublicationActionState;
}
const offer = {
  marketLabel: "France (FR)",
  scope: "listing",
  formattedPrice: "59,90 €",
  affiliateHref: "https://affiliate.example/fc",
  affiliateDisplayValue: "https://affiliate.example/fc",
  availabilityLabel: "Disponible",
} satisfies ProviderProductMarketOfferPresentation;
const action = async (state: ProviderProductComponentPublicationActionState) =>
  state;

function render(
  state: ProviderProductComponentPublicationActionState = { kind: "idle" },
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"flight-controller"> =
    initialEvaluation,
) {
  return renderToStaticMarkup(
    <ProviderProductFlightControllerPublicationForm
      action={action}
      initialState={state}
      initialEvaluation={evaluation}
      marketOffer={offer}
    />,
  );
}

function renderedTechnicalInput(
  html: string,
  name: "has_osd" | "has_barometer",
) {
  const input = html.match(
    new RegExp(`<input(?=[^>]*name="${name}")[^>]*>`),
  )?.[0];

  expect(input).toBeDefined();
  return input ?? "";
}

function renderedTechnicalInputValue(
  html: string,
  name: "has_osd" | "has_barometer",
) {
  return (
    renderedTechnicalInput(html, name)
      .match(/value="([^"]*)"/)?.[1] ?? ""
  );
}

describe("ProviderProductFlightControllerPublicationForm", () => {
  it("keeps the useActionState wrapper free of local synchronization", async () => {
    const formData = new FormData();
    const nextState = previewStateWithBooleans(true, false);
    const boundAction = vi.fn(async () => nextState);

    const result = await executeFlightControllerPublicationAction(
      boundAction,
      { kind: "idle" },
      formData,
    );

    expect(boundAction).toHaveBeenCalledExactlyOnceWith(
      { kind: "idle" },
      formData,
    );
    expect(result).toBe(nextState);
  });

  it("renders identity and the exact thirteen canonical specifications", () => {
    const html = render();
    for (const name of [
      "brand",
      "model",
      "slug",
      "description",
      "imageUrl",
      "controller_type",
      "mcu",
      "gyro",
      "uart_count",
      "motor_output_count",
      "min_battery_cells",
      "max_battery_cells",
      "mount_pattern_mm",
      "firmware",
      "has_osd",
      "blackbox_storage_mb",
      "has_barometer",
      "fc_weight_grams",
    ]) {
      expect(html).toContain(`name="${name}"`);
    }
  });

  it("prefills five extracted fields and invents none of the eight manual fields", () => {
    const html = render();
    for (const [name, value] of [
      ["mcu", "F405"],
      ["gyro", "BMI270"],
      ["mount_pattern_mm", "30.5x30.5"],
      ["min_battery_cells", "3"],
      ["max_battery_cells", "6"],
    ]) {
      expect(html).toMatch(
        new RegExp(
          `<input(?=[^>]*name="${name}")(?=[^>]*value="${value}")`,
        ),
      );
    }
    for (const name of [
      "controller_type",
      "uart_count",
      "motor_output_count",
      "firmware",
      "blackbox_storage_mb",
      "fc_weight_grams",
    ]) {
      expect(html).toMatch(
        new RegExp(`<input(?=[^>]*name="${name}")(?=[^>]*value="")`),
      );
    }
    for (
      const name of ["has_osd", "has_barometer"] as const
    ) {
      expect(renderedTechnicalInputValue(html, name)).toBe("");
      expect(renderedTechnicalInput(html, name)).toContain(
        'readOnly=""',
      );
    }
  });

  it("serializes both booleans from the technical source", () => {
    const html = render(
      previewStateWithBooleans(true, false),
    );

    expect(
      renderedTechnicalInputValue(html, "has_osd"),
    ).toBe("true");

    expect(
      renderedTechnicalInputValue(html, "has_barometer"),
    ).toBe("false");

    expect(html).not.toContain('<select name="has_osd"');
    expect(html).not.toContain('<select name="has_barometer"');
  });

  it("updates has_osd and has_barometer independently", () => {
    const initial = {
      values: createFlightControllerPublicationFormValues(
        { kind: "idle" },
        initialDraft,
      ),
      previewIsCurrent: true,
    };
    expect(initial.values.has_osd).toBe("");
    expect(initial.values.has_barometer).toBe("");

    const afterOsd = updateFlightControllerBooleanFormControlState(
      initial,
      "has_osd",
      "true",
    );
    expect(afterOsd.values.has_osd).toBe("true");
    expect(afterOsd.values.has_barometer).toBe("");

    const afterBarometer = updateFlightControllerBooleanFormControlState(
      afterOsd,
      "has_barometer",
      "false",
    );
    expect(afterBarometer.values.has_osd).toBe("true");
    expect(afterBarometer.values.has_barometer).toBe("false");
  });

  it.each([
    { hasOsd: true, hasBarometer: false, osdValue: "true", barometerValue: "false" },
    { hasOsd: false, hasBarometer: true, osdValue: "false", barometerValue: "true" },
  ])(
    "restores OSD=$osdValue and barometer=$barometerValue from a validated preview",
    ({ hasOsd, hasBarometer, osdValue, barometerValue }) => {
      const state = previewStateWithBooleans(hasOsd, hasBarometer);
      const restored = reconcileFlightControllerPublicationFormControlState(
        {
          values: createFlightControllerPublicationFormValues(
            { kind: "idle" },
            initialDraft,
          ),
          previewIsCurrent: false,
        },
        state,
      );
      const html = render(state);

      expect(restored.values.has_osd).toBe(osdValue);
      expect(restored.values.has_barometer).toBe(barometerValue);
      expect(
        renderedTechnicalInputValue(html, "has_osd"),
      ).toBe(osdValue);

      expect(
        renderedTechnicalInputValue(html, "has_barometer"),
      ).toBe(barometerValue);

      expect(html.match(/name="has_osd"/g)).toHaveLength(1);
      expect(html.match(/name="has_barometer"/g)).toHaveLength(1);

      expect(
        renderedTechnicalInput(html, "has_osd"),
      ).toContain('aria-hidden="true"');

      expect(
        renderedTechnicalInput(html, "has_barometer"),
      ).toContain('aria-hidden="true"');
    },
  );

  it("invalidates a preview on one boolean change and restores publication after a new preview", () => {
    const state = previewStateWithBooleans(true, false);
    const current = reconcileFlightControllerPublicationFormControlState(
      {
        values: createFlightControllerPublicationFormValues(
          { kind: "idle" },
          initialDraft,
        ),
        previewIsCurrent: false,
      },
      state,
    );
    const edited = updateFlightControllerBooleanFormControlState(
      current,
      "has_osd",
      "false",
    );

    expect(edited.previewIsCurrent).toBe(false);
    expect(edited.values.has_barometer).toBe("false");
    expect(
      hasValidatedFlightControllerPublicationPreview({
        state,
        lastSuccessfulPreview: null,
        previewIsCurrent: edited.previewIsCurrent,
      }),
    ).toBe(false);

    const refreshedState = previewStateWithBooleans(false, true);
    const refreshed = reconcileFlightControllerPublicationFormControlState(
      edited,
      refreshedState,
    );
    expect(refreshed.values.has_osd).toBe("false");
    expect(refreshed.values.has_barometer).toBe("true");
    expect(refreshed.previewIsCurrent).toBe(true);
    expect(
      hasValidatedFlightControllerPublicationPreview({
        state: refreshedState,
        lastSuccessfulPreview: null,
        previewIsCurrent: refreshed.previewIsCurrent,
      }),
    ).toBe(true);
    const publishButton = render(refreshedState).match(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")[^>]*>/,
    )?.[0];
    expect(publishButton).not.toMatch(/\sdisabled(?:=|\s|>)/);
  });

  it("preserves both entered booleans after a recoverable error", () => {
    const current = updateFlightControllerBooleanFormControlState(
      updateFlightControllerBooleanFormControlState(
        {
          values: createFlightControllerPublicationFormValues(
            { kind: "idle" },
            initialDraft,
          ),
          previewIsCurrent: false,
        },
        "has_osd",
        "true",
      ),
      "has_barometer",
      "false",
    );
    const preserved = reconcileFlightControllerPublicationFormControlState(
      current,
      {
        kind: "error",
        category: "flight-controller",
        code: "publication-failed",
        message: "Erreur sûre.",
        issues: [],
      },
    );

    expect(preserved).toBe(current);
    expect(preserved.values.has_osd).toBe("true");
    expect(preserved.values.has_barometer).toBe("false");
  });

  it("renders strict integer and positive weight constraints", () => {
    const html = render();
    for (const name of [
      "uart_count",
      "motor_output_count",
      "min_battery_cells",
      "max_battery_cells",
      "blackbox_storage_mb",
    ]) {
      expect(html).toMatch(
        new RegExp(
          `<input(?=[^>]*name="${name}")(?=[^>]*min="1")(?=[^>]*step="1")`,
        ),
      );
    }
    expect(html).toMatch(
      /<input(?=[^>]*name="fc_weight_grams")(?=[^>]*min="0.01")(?=[^>]*step="any")/,
    );
    expect(html).toContain("Données techniques publiées");
    expect(html).not.toContain(
      "La valeur maximale doit être supérieure ou égale à la valeur minimale.",
    );
  });

  it("renders server readiness, blockers, warnings, and stale acknowledgements", () => {
    const html = render();
    expect(html).toContain("Brouillon incomplet");
    expect(html).toContain(blocker.message);
    expect(html).toContain(warning.message);
    expect(html).toContain("Avertissements non reconnus");
    expect(html).toContain("Reconnaissances devenues obsolètes");
  });

  it("submits acknowledgements only as current code and fingerprint", () => {
    const html = render();
    const value = createFlightControllerQualityAcknowledgementValue(warning);
    expect(JSON.parse(value)).toEqual({ code: warning.code, fingerprint });
    expect(html).toContain('name="qualityWarningAcknowledgement"');
    expect(html).toContain(value.replaceAll('"', "&quot;"));
    expect(value).not.toContain("message");
    expect(value).not.toContain("severity");
  });

  it("renders distinct labelled checkboxes for warnings sharing a code", () => {
    const warnings = [
      {
        code: "confirmed-value-differs-from-extraction",
        severity: "warning",
        message: "Le MCU confirmé diffère de l'extraction.",
        fields: ["specifications.mcu"],
        details: {},
        fingerprint: `flight-controller-quality-v1:${"c".repeat(64)}`,
      },
      {
        code: "confirmed-value-differs-from-extraction",
        severity: "warning",
        message: "Le gyroscope confirmé diffère de l'extraction.",
        fields: ["specifications.gyro"],
        details: {},
        fingerprint: `flight-controller-quality-v1:${"d".repeat(64)}`,
      },
    ] satisfies readonly FlightControllerPublicationQualityWarning[];
    const html = render(undefined, {
      ...initialEvaluation,
      quality: {
        ...initialEvaluation.quality,
        warnings,
        unacknowledgedWarnings: warnings,
      },
    });
    const inputs = [
      ...html.matchAll(
        /<input(?=[^>]*name="qualityWarningAcknowledgement")[^>]*>/g,
      ),
    ].map((match) => match[0]);
    const ids = inputs.map(
      (input) => input.match(/\sid="([^"]+)"/)?.[1],
    );

    expect(inputs).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(ids.every(Boolean)).toBe(true);
    for (const [index, input] of inputs.entries()) {
      const id = ids[index];
      expect(html).toContain(`for="${id}"`);
      expect(id).toMatch(/^[A-Za-z0-9_-]+$/);

      const encodedValue = input.match(/\svalue="([^"]+)"/)?.[1];
      expect(encodedValue).toBeDefined();
      expect(JSON.parse(encodedValue!.replaceAll("&quot;", '"'))).toEqual({
        code: warnings[index].code,
        fingerprint: warnings[index].fingerprint,
      });
    }
  });

  it("requires a current valid server preview before publication", () => {
    expect(render()).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")(?=[^>]*disabled)[^>]*>/,
    );
    expect(
      hasValidatedFlightControllerPublicationPreview({
        state: previewState,
        lastSuccessfulPreview: null,
        previewIsCurrent: false,
      }),
    ).toBe(false);

    const button = render(previewState, previewEvaluation).match(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")[^>]*>/,
    )?.[0];
    expect(button).toBeDefined();
    expect(button).not.toMatch(/\sdisabled(?:=|\s|>)/);
  });

  it("keeps the latest preview visible after an error without keeping it current", () => {
    const lastSuccessfulPreview: LastSuccessfulFlightControllerPublicationPreview = {
      evaluation: previewEvaluation,
      parsedForm,
    };
    const displayed = resolveFlightControllerPublicationDisplayedPreview({
      state: {
        kind: "error",
        category: "flight-controller",
        code: "publication-failed",
        message: "Erreur sûre.",
        issues: [],
      },
      lastSuccessfulPreview,
      initialEvaluation,
    });

    expect(displayed).toBe(lastSuccessfulPreview);
    expect(
      hasValidatedFlightControllerPublicationPreview({
        state: { kind: "idle" },
        lastSuccessfulPreview,
        previewIsCurrent: false,
      }),
    ).toBe(false);
  });

  it("contains no price, offer, note, category, or server identifier field", () => {
    const html = render();
    for (const name of [
      "note",
      "price",
      "currency",
      "market",
      "offer",
      "availability",
      "affiliateUrl",
      "category",
      "providerProductId",
      "publicationId",
      "publicComponentId",
      "status",
    ]) {
      expect(html).not.toContain(`name="${name}"`);
    }
    expect(html).toContain('name="confirmPublication"');
    expect(html).toContain('value="on"');
    expect(html).toContain('name="intent"');
  });

  it("uses the generic feedback and server slug for changed true and false", () => {
    for (const changed of [true, false]) {
      const html = render({
        kind: "published",
        category: "flight-controller",
        result: {
          providerProductId: "provider-fc",
          publicComponentId: "component-fc",
          publicationId: "publication-fc",
          category: "flight-controller",
          slug: "server-flight-controller-slug",
          publicationStatus: "published",
          componentCatalogStatus: "active",
          acknowledgedWarningCodes: [],
          changed,
        },
      });
      expect(html).toContain("Publication enregistrée");
      expect(html).toContain(
        'href="/builder/components/flight-controller/server-flight-controller-slug"',
      );
      expect(html).not.toContain("server-flight-controller-preview");
      expect(html).not.toContain('name="intent"');
    }
  });

  it("keeps the form usable with only a safe recoverable error", () => {
    const html = render({
      kind: "error",
      category: "flight-controller",
      code: "publication-failed",
      message: "Publication impossible pour le moment.",
      issues: [],
    });
    expect(html).toContain('role="alert"');
    expect(html).toContain("Publication impossible pour le moment.");
    expect(html).toContain('name="brand"');
    expect(html).not.toMatch(/DATABASE_URL|postgres:\/\/|stack/i);
  });
});
