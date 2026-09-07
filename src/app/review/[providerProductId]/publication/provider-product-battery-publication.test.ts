import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  createProviderProductComponentPublicationEvaluationService,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluator,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation-types";
import {
  prepareBatteryPublicationDraft,
} from "../../../../server/provider-publication-readiness/battery-publication-draft";
import {
  createInitialBatteryPublicationParsedForm,
  loadInitialBatteryPublicationEvaluation,
} from "./provider-product-battery-publication";

const evaluation = {
  category: "battery",
  draft: prepareBatteryPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-battery",
      reviewStatus: "approved",
      reviewedCategory: "battery",
      title: "Tattu R-Line LiPo 6S 1300mAh",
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
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"battery">;

function service() {
  const battery = vi.fn<
    ProviderProductComponentPublicationEvaluator<"battery">
  >();
  battery.mockResolvedValue(evaluation);
  const unexpected = async () => {
    throw new Error("Unexpected publication evaluation.");
  };

  return {
    battery,
    service:
      createProviderProductComponentPublicationEvaluationService({
        evaluators: {
          battery,
          esc: unexpected,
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

describe("initial battery publication evaluation", () => {
  it("creates the exact server-controlled initial parsed form", () => {
    expect(
      createInitialBatteryPublicationParsedForm(
        "provider-product-battery",
      ),
    ).toEqual({
      category: "battery",
      intent: "preview",
      confirmed: false,
      executionArguments: {
        input: {
          providerProductId: "provider-product-battery",
          overrides: {},
          acknowledgedQualityWarnings: [],
        },
      },
    });
  });

  it("evaluates battery exactly once with the correlated parsed form", async () => {
    const fake = service();
    const result = await loadInitialBatteryPublicationEvaluation({
      providerProductId: "provider-product-battery",
      evaluationService: fake.service,
    });

    expect(fake.battery).toHaveBeenCalledTimes(1);
    expect(fake.battery).toHaveBeenCalledWith({
      category: "battery",
      parsedForm: result.parsedForm,
    });
    expect(result.evaluation).toBe(evaluation);
  });

  it("keeps an incomplete draft available for the form", async () => {
    const result = await loadInitialBatteryPublicationEvaluation({
      providerProductId: "provider-product-battery",
      evaluationService: service().service,
    });

    expect(result.evaluation.draft.readiness.status).toBe("incomplete");
  });

  it("does not execute publication, mutation, transaction, or FormData", () => {
    const source = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-product-battery-publication.ts",
      "utf8",
    );

    expect(source).not.toMatch(
      /\b(executePublication|withTransaction|TransactionSql|FormData)\b/,
    );
  });
});
