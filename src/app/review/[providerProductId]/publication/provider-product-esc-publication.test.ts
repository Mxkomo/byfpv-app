import { describe, expect, it, vi } from "vitest";
import { createProviderProductComponentPublicationEvaluationService } from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluator,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation-types";
import { prepareEscPublicationDraft } from "../../../../server/provider-publication-readiness";
import {
  createInitialEscPublicationParsedForm,
  loadInitialEscPublicationEvaluation,
} from "./provider-product-esc-publication";

const evaluation = {
  category: "esc",
  draft: prepareEscPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-esc",
      reviewStatus: "approved",
      reviewedCategory: "esc",
      title: "Hobbywing XRotor ESC",
      imageUrl: null,
    },
    extraction: null,
  }),
  quality: {
    blockers: [], warnings: [], acknowledgedWarnings: [],
    unacknowledgedWarnings: [], staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"esc">;

function service() {
  const esc = vi.fn<ProviderProductComponentPublicationEvaluator<"esc">>();
  esc.mockResolvedValue(evaluation);
  const unexpected = async () => {
    throw new Error("Unexpected publication evaluation.");
  };
  return {
    esc,
    service: createProviderProductComponentPublicationEvaluationService({
      evaluators: {
        battery: unexpected,
        esc,
        "flight-controller": unexpected,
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

describe("initial esc publication evaluation", () => {
  it("creates the exact server-controlled initial parsed form", () => {
    expect(createInitialEscPublicationParsedForm("provider-product-esc")).toEqual({
      category: "esc",
      intent: "preview",
      confirmed: false,
      executionArguments: {
        input: {
          providerProductId: "provider-product-esc",
          overrides: {},
          acknowledgedQualityWarnings: [],
        },
      },
    });
  });

  it("evaluates esc once and keeps an incomplete draft displayable", async () => {
    const fake = service();
    const result = await loadInitialEscPublicationEvaluation({
      providerProductId: "provider-product-esc",
      evaluationService: fake.service,
    });
    expect(fake.esc).toHaveBeenCalledExactlyOnceWith({
      category: "esc",
      parsedForm: result.parsedForm,
    });
    expect(result.evaluation).toBe(evaluation);
    expect(result.evaluation.draft.readiness.status).toBe("incomplete");
  });
});
