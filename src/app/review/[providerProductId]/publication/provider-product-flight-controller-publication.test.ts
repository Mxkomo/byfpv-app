import { describe, expect, it, vi } from "vitest";
import {
  createProviderProductComponentPublicationEvaluationService,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluator,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation-types";
import { prepareFlightControllerPublicationDraft } from "../../../../server/provider-publication-readiness";
import {
  createInitialFlightControllerPublicationParsedForm,
  loadInitialFlightControllerPublicationEvaluation,
} from "./provider-product-flight-controller-publication";

const evaluation = {
  category: "flight-controller",
  draft: prepareFlightControllerPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-fc",
      reviewStatus: "approved",
      reviewedCategory: "flight-controller",
      title: "SpeedyBee F405 V4 Flight Controller",
      imageUrl: null,
    },
    extraction: null,
  }),
  quality: {
    blockers: [],
    warnings: [],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;

function createService() {
  const flightController = vi.fn<
    ProviderProductComponentPublicationEvaluator<"flight-controller">
  >();
  flightController.mockResolvedValue(evaluation);
  const unexpected = async () => {
    throw new Error("Unexpected category evaluation.");
  };

  return {
    flightController,
    service: createProviderProductComponentPublicationEvaluationService({
      evaluators: {
        battery: unexpected,
        esc: unexpected,
        "flight-controller": flightController,
        "fpv-camera": unexpected,
        "video-transmitter": unexpected,
        "video-antenna": unexpected,
        "digital-vtx-system": unexpected,
        "radio-receiver": unexpected,
        "gps-module": unexpected,
        buzzer: unexpected,
        frame: unexpected,
        motor: unexpected,
        propeller: unexpected,
      },
    }),
  };
}

describe("initial flight controller publication evaluation", () => {
  it("creates the read-only initial preview request", () => {
    expect(
      createInitialFlightControllerPublicationParsedForm(
        "provider-product-fc",
      ),
    ).toEqual({
      category: "flight-controller",
      intent: "preview",
      confirmed: false,
      executionArguments: {
        input: {
          providerProductId: "provider-product-fc",
          overrides: {},
          acknowledgedQualityWarnings: [],
        },
      },
    });
  });

  it("loads the incomplete evaluation through the generic service", async () => {
    const fake = createService();
    const result = await loadInitialFlightControllerPublicationEvaluation({
      providerProductId: "provider-product-fc",
      evaluationService: fake.service,
    });

    expect(fake.flightController).toHaveBeenCalledExactlyOnceWith({
      category: "flight-controller",
      parsedForm: result.parsedForm,
    });
    expect(result.evaluation).toBe(evaluation);
    expect(result.evaluation.draft.readiness.status).toBe("incomplete");
  });

  it("propagates unknown evaluation failures by identity", async () => {
    const failure = new Error("Programming failure.");
    const fake = createService();
    fake.flightController.mockRejectedValue(failure);

    await expect(
      loadInitialFlightControllerPublicationEvaluation({
        providerProductId: "provider-product-fc",
        evaluationService: fake.service,
      }),
    ).rejects.toBe(failure);
  });
});
