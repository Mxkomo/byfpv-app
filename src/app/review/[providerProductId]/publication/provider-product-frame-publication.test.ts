import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluator,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation-types";
import {
  createProviderProductComponentPublicationEvaluationService,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation";
import {
  prepareFramePublicationDraft,
} from "../../../../server/provider-publication-readiness/frame-publication-draft";
import {
  createInitialFramePublicationParsedForm,
  loadInitialFramePublicationEvaluation,
} from "./provider-product-frame-publication";

const evaluation = {
  category: "frame",
  draft: prepareFramePublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-frame",
      reviewStatus: "approved",
      reviewedCategory: "frame",
      title: "ByFPV Frame",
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
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"frame">;

function service() {
  const evaluateFrame = vi.fn<
    ProviderProductComponentPublicationEvaluator<"frame">
  >();
  evaluateFrame.mockResolvedValue(evaluation);
  const battery:
    ProviderProductComponentPublicationEvaluator<"battery"> =
    async () => {
      throw new Error("Unexpected battery evaluation.");
    };
  const motor: ProviderProductComponentPublicationEvaluator<"motor"> =
    async () => {
      throw new Error("Unexpected motor evaluation.");
    };
  const esc: ProviderProductComponentPublicationEvaluator<"esc"> =
    async () => {
      throw new Error("Unexpected ESC evaluation.");
    };
  const propeller:
    ProviderProductComponentPublicationEvaluator<"propeller"> =
    async () => {
      throw new Error("Unexpected propeller evaluation.");
    };

  return {
    evaluate: evaluateFrame,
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
          frame: evaluateFrame,
          motor,
          propeller,
        },
      }),
  };
}

describe("initial frame publication evaluation", () => {
  it("creates the exact initial frame parsed form", () => {
    const parsedForm =
      createInitialFramePublicationParsedForm("provider-product-frame");

    expect(parsedForm.category).toBe("frame");
    expect(parsedForm.executionArguments.input.providerProductId).toBe(
      "provider-product-frame",
    );
  });

  it("uses preview intent", () => {
    expect(
      createInitialFramePublicationParsedForm("provider-product-frame").intent,
    ).toBe("preview");
  });

  it("keeps initial publication confirmation false", () => {
    expect(
      createInitialFramePublicationParsedForm("provider-product-frame")
        .confirmed,
    ).toBe(false);
  });

  it("starts with empty overrides", () => {
    expect(
      createInitialFramePublicationParsedForm("provider-product-frame")
        .executionArguments.input.overrides,
    ).toEqual({});
  });

  it("starts with no quality acknowledgement", () => {
    expect(
      createInitialFramePublicationParsedForm("provider-product-frame")
        .executionArguments.input.acknowledgedQualityWarnings,
    ).toEqual([]);
  });

  it("evaluates the initial frame request exactly once", async () => {
    const fake = service();

    await loadInitialFramePublicationEvaluation({
      providerProductId: "provider-product-frame",
      evaluationService: fake.service,
    });

    expect(fake.evaluate).toHaveBeenCalledTimes(1);
  });

  it("passes the exact category and parsed form to the evaluation service", async () => {
    const fake = service();
    const result = await loadInitialFramePublicationEvaluation({
      providerProductId: "provider-product-frame",
      evaluationService: fake.service,
    });

    expect(fake.evaluate).toHaveBeenCalledWith({
      category: "frame",
      parsedForm: result.parsedForm,
    });
    expect(result.evaluation).toBe(evaluation);
  });

  it("contains no publication, transaction, or FormData execution", () => {
    const source = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-frame-publication.ts",
      "utf8",
    );

    expect(source).not.toMatch(
      /\b(withTransaction|TransactionSql|FormData|executePublication)\b/,
    );
  });
});
