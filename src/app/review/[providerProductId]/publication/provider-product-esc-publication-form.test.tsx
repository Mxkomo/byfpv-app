import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ProviderProductMarketOfferPresentation } from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  EscPublicationQualityBlocker,
  EscPublicationQualityWarning,
} from "../../../../server/esc-publication-quality";
import type { ProviderProductComponentPublicationActionState } from "../../../../server/provider-product-component-publication-action";
import type { ProviderProductComponentPublicationEvaluationResultFor } from "../../../../server/provider-product-component-publication-evaluation";
import type { ParsedProviderProductComponentPublicationFormFor } from "../../../../server/provider-product-component-publication-form";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../../../../server/product-spec-extraction/product-spec-extractor";
import { prepareEscPublicationDraft } from "../../../../server/provider-publication-readiness";
import {
  createEscPublicationFormValues,
  createEscQualityAcknowledgementValue,
  hasValidatedEscPublicationPreview,
  ProviderProductEscPublicationForm,
  resolveEscPublicationDisplayedPreview,
  type LastSuccessfulEscPublicationPreview,
} from "./provider-product-esc-publication-form";

const fingerprint = `esc-quality-v1:${"a".repeat(64)}`;
const staleFingerprint = `esc-quality-v1:${"b".repeat(64)}`;
const warning = {
  code: "classification-unknown",
  severity: "warning",
  message: "La classification ESC doit être confirmée.",
  fields: [],
  details: {},
  fingerprint,
} satisfies EscPublicationQualityWarning;
const blocker = {
  code: "placeholder-brand",
  severity: "blocking",
  message: "La marque doit être remplacée.",
  fields: ["identity.brand"],
  details: {},
  fingerprint: null,
} satisfies EscPublicationQualityBlocker;

function extracted<T>(value: T, evidence: string) {
  return {
    value,
    confidence: "high" as const,
    evidence,
  };
}

const initialDraft = prepareEscPublicationDraft({
  providerProduct: {
    providerProductId: "provider-esc",
    reviewStatus: "approved",
    reviewedCategory: "esc",
    title: "Hobbywing XRotor 60A 4-in-1 ESC",
    imageUrl: "https://example.test/esc.jpg",
  },
  extraction: {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "esc",
    specifications: {
      architecture: extracted("4in1", "4-in-1"),
      continuousCurrentA: extracted(60, "60A"),
      burstCurrentA: extracted(80, "80A burst"),
      inputCellMin: extracted(3, "3-6S"),
      inputCellMax: extracted(6, "3-6S"),
    },
  },
});

const initialEvaluation = {
  category: "esc",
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
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"esc">;

const parsedForm = {
  category: "esc",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-esc",
      overrides: {
        brand: "Hobbywing",
        model: "XRotor 60A 4-in-1",
        slug: "hobbywing-xrotor-60a-4in1",
        description: "ESC FPV",
        imageUrl: "https://example.test/preview-esc.jpg",
        specifications: {
          esc_type: "4in1",
          motor_output_count: 4,
          continuous_current_amps: 60,
          burst_current_amps: 80,
          min_battery_cells: 3,
          max_battery_cells: 6,
          mount_pattern_mm: "30.5x30.5",
          firmware: "BLHeli_32",
          power_connector_type: "XT60",
          esc_weight_grams: 17.5,
        },
      },
      acknowledgedQualityWarnings: [
        { code: warning.code, fingerprint: warning.fingerprint },
      ],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"esc">;

const readyDraft = prepareEscPublicationDraft({
  providerProduct: {
    providerProductId: "provider-esc",
    reviewStatus: "approved",
    reviewedCategory: "esc",
    title: "Hobbywing XRotor 60A 4-in-1 ESC",
    imageUrl: null,
  },
  extraction: null,
  overrides: parsedForm.executionArguments.input.overrides,
});
const previewEvaluation = {
  category: "esc",
  draft: readyDraft,
  quality: {
    blockers: [],
    warnings: [warning],
    acknowledgedWarnings: [warning],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"esc">;
const previewState = {
  kind: "validated-preview",
  category: "esc",
  parsedForm,
  evaluation: previewEvaluation,
} satisfies ProviderProductComponentPublicationActionState;
const offer = {
  marketLabel: "France (FR)",
  scope: "listing",
  formattedPrice: "49,90 €",
  affiliateHref: "https://affiliate.example/esc",
  affiliateDisplayValue: "https://affiliate.example/esc",
  availabilityLabel: "Disponible",
} satisfies ProviderProductMarketOfferPresentation;
const action = async (state: ProviderProductComponentPublicationActionState) =>
  state;

function render(
  state: ProviderProductComponentPublicationActionState = { kind: "idle" },
  evaluation: ProviderProductComponentPublicationEvaluationResultFor<"esc"> =
    initialEvaluation,
) {
  return renderToStaticMarkup(
    <ProviderProductEscPublicationForm
      action={action}
      initialState={state}
      initialEvaluation={evaluation}
      marketOffer={offer}
    />,
  );
}

describe("ProviderProductEscPublicationForm", () => {
  it("renders identity and the exact ten ESC specifications", () => {
    const html = render();
    for (const name of [
      "brand", "model", "slug", "description", "imageUrl", "esc_type",
      "motor_output_count", "continuous_current_amps", "burst_current_amps",
      "min_battery_cells", "max_battery_cells", "mount_pattern_mm", "firmware",
      "power_connector_type", "esc_weight_grams",
    ]) {
      expect(html).toContain(`name="${name}"`);
    }
  });

  it("prefills five extracted fields and leaves five manual fields empty", () => {
    const html = render();
    for (const [name, value] of [
      ["esc_type", "4in1"], ["continuous_current_amps", "60"],
      ["burst_current_amps", "80"], ["min_battery_cells", "3"],
      ["max_battery_cells", "6"],
    ]) {
      expect(html).toMatch(new RegExp(`<input(?=[^>]*name="${name}")(?=[^>]*value="${value}")`));
    }
    for (const name of [
      "motor_output_count", "mount_pattern_mm", "firmware",
      "power_connector_type", "esc_weight_grams",
    ]) {
      expect(html).toMatch(new RegExp(`<input(?=[^>]*name="${name}")(?=[^>]*value="")`));
    }
  });

  it("renders useful positive and integer numeric constraints", () => {
    const html = render();
    for (const name of ["motor_output_count", "min_battery_cells", "max_battery_cells"]) {
      expect(html).toMatch(new RegExp(`<input(?=[^>]*name="${name}")(?=[^>]*min="1")(?=[^>]*step="1")`));
    }
    for (const name of ["continuous_current_amps", "burst_current_amps", "esc_weight_grams"]) {
      expect(html).toMatch(new RegExp(`<input(?=[^>]*name="${name}")(?=[^>]*min="0.01")(?=[^>]*step="any")`));
    }
  });

  it("renders blockers, warnings, acknowledged and stale states", () => {
    const html = render();
    expect(html).toContain(blocker.message);
    expect(html).toContain(warning.message);
    expect(html).toContain("Avertissements reconnus");
    expect(html).toContain("Avertissements non reconnus");
    expect(html).toContain("Reconnaissances devenues obsolètes");
  });

  it("submits warnings only as code and fingerprint JSON", () => {
    const html = render();
    const value = createEscQualityAcknowledgementValue(warning);
    expect(JSON.parse(value)).toEqual({ code: warning.code, fingerprint });
    expect(html).toContain('name="qualityWarningAcknowledgement"');
    expect(html).toContain(value.replaceAll('"', "&quot;"));
  });

  it("keeps publication disabled without a valid current preview", () => {
    const html = render();
    expect(html).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")(?=[^>]*disabled)[^>]*>/,
    );
    expect(
      hasValidatedEscPublicationPreview({
        state: previewState,
        lastSuccessfulPreview: null,
        previewIsCurrent: false,
      }),
    ).toBe(false);
  });

  it("enables publication for a current valid server preview", () => {
    const html = render(previewState, previewEvaluation);
    const button = html.match(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")[^>]*>/,
    )?.[0];
    expect(button).toBeDefined();
    expect(button).not.toMatch(/\sdisabled(?:=|\s|>)/);
  });

  it("keeps the last preview visible after an error but not current", () => {
    const lastSuccessfulPreview: LastSuccessfulEscPublicationPreview = {
      evaluation: previewEvaluation,
      parsedForm,
    };
    const displayed = resolveEscPublicationDisplayedPreview({
      state: { kind: "error", category: "esc", code: "publication-failed", message: "Erreur sûre.", issues: [] },
      lastSuccessfulPreview,
      initialEvaluation,
    });
    expect(displayed).toBe(lastSuccessfulPreview);
    expect(
      hasValidatedEscPublicationPreview({
        state: { kind: "idle" }, lastSuccessfulPreview, previewIsCurrent: false,
      }),
    ).toBe(false);
  });

  it("contains no note, price, offer, category, or server identifier field", () => {
    const html = render();
    for (const name of [
      "note", "price", "market", "availability", "affiliateUrl", "category",
      "providerProductId", "publicationId", "publicComponentId", "status",
    ]) {
      expect(html).not.toContain(`name="${name}"`);
    }
    expect(html).toContain('name="confirmPublication"');
    expect(html).toContain('value="on"');
    expect(html).toContain('name="intent"');
  });

  it("uses preview values before the initial draft", () => {
    expect(createEscPublicationFormValues(previewState, initialDraft).slug).toBe(
      "hobbywing-xrotor-60a-4in1",
    );
  });
});
