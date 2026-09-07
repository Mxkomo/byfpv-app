import { describe, expect, it, vi } from "vitest";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluator,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation-types";
import {
  createProviderProductComponentPublicationEvaluationService,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation";
import {
  preparePropellerPublicationDraft,
} from "../../../../server/provider-publication-readiness/propeller-publication-draft";
import {
  createInitialPropellerPublicationParsedForm,
  loadInitialPropellerPublicationEvaluation,
} from "./provider-product-propeller-publication";

const evaluation = {
  category: "propeller",
  draft: preparePropellerPublicationDraft({
    providerProduct: {
      id: "provider-product-propeller",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "ByFPV 5x3 Propeller",
      imageUrl: null,
    },
    extraction: null,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarningCodes: [],
    missingAcknowledgementCodes: [],
    canPublish: false,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"propeller">;

function evaluationService() {
  const propeller = vi.fn<
    ProviderProductComponentPublicationEvaluator<"propeller">
  >();
  propeller.mockResolvedValue(evaluation);
  const battery:
    ProviderProductComponentPublicationEvaluator<"battery"> =
    async () => {
      throw new Error("Unexpected battery evaluation.");
    };
  const frame: ProviderProductComponentPublicationEvaluator<"frame"> =
    async () => {
      throw new Error("Unexpected frame evaluation.");
    };
  const motor: ProviderProductComponentPublicationEvaluator<"motor"> =
    async () => {
      throw new Error("Unexpected motor evaluation.");
    };
  const esc: ProviderProductComponentPublicationEvaluator<"esc"> =
    async () => {
      throw new Error("Unexpected ESC evaluation.");
    };

  return {
    evaluate: propeller,
    service:
      createProviderProductComponentPublicationEvaluationService({
        evaluators: {
          battery,
          esc,
          "flight-controller": async () => {
            throw new Error("Unexpected Flight Controller evaluation.");
          },
          "fpv-camera": async () => {
            throw new Error("Unexpected FPV camera evaluation.");
          },
          "video-transmitter": async () => {
            throw new Error("Unexpected video transmitter evaluation.");
          },
          "video-antenna": async () => {
            throw new Error("Unexpected video antenna evaluation.");
          },
          "digital-vtx-system": async () => {
            throw new Error("Unexpected digital vtx system evaluation.");
          },
          "radio-receiver": async () => {
            throw new Error("Unexpected radio receiver evaluation.");
          },
          "gps-module": async () => {
            throw new Error("Unexpected GPS module evaluation.");
          },
          buzzer: async () => {
            throw new Error("Unexpected buzzer evaluation.");
          },
          frame,
          motor,
          propeller,
        },
      }),
  };
}

describe("initial propeller publication evaluation", () => {
  it("creates the exact initial propeller parsed form", () => {
    const parsedForm =
      createInitialPropellerPublicationParsedForm(
        "provider-product-propeller",
      );

    expect(parsedForm.category).toBe("propeller");
    expect(parsedForm.executionArguments.input.providerProductId).toBe(
      "provider-product-propeller",
    );
  });

  it("uses preview intent", () => {
    expect(
      createInitialPropellerPublicationParsedForm(
        "provider-product-propeller",
      ).intent,
    ).toBe("preview");
  });

  it("keeps initial publication confirmation false", () => {
    expect(
      createInitialPropellerPublicationParsedForm(
        "provider-product-propeller",
      ).confirmed,
    ).toBe(false);
  });

  it("starts with empty overrides", () => {
    expect(
      createInitialPropellerPublicationParsedForm(
        "provider-product-propeller",
      ).executionArguments.input.overrides,
    ).toEqual({});
  });

  it("starts with no quality acknowledgement codes", () => {
    expect(
      createInitialPropellerPublicationParsedForm(
        "provider-product-propeller",
      ).executionArguments.input.acknowledgedQualityWarningCodes,
    ).toEqual([]);
  });

  it("evaluates the exact initial propeller request once", async () => {
    const fake = evaluationService();
    const result = await loadInitialPropellerPublicationEvaluation({
      providerProductId: "provider-product-propeller",
      evaluationService: fake.service,
    });

    expect(fake.evaluate).toHaveBeenCalledTimes(1);
    expect(fake.evaluate).toHaveBeenCalledWith({
      category: "propeller",
      parsedForm: result.parsedForm,
    });
    expect(result.evaluation).toBe(evaluation);
  });
});
