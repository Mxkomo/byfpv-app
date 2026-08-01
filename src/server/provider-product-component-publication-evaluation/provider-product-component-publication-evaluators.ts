import type {
  loadBatteryPublicationSource,
  narrowBatteryPublicationExtraction,
  toBatteryPublicationDraftProviderProduct,
} from "../battery-publication";
import type {
  evaluateBatteryPublicationQuality,
} from "../battery-publication-quality";
import type {
  loadEscPublicationSource,
  narrowEscPublicationExtraction,
  toEscPublicationDraftProviderProduct,
} from "../esc-publication";
import type { evaluateEscPublicationQuality } from "../esc-publication-quality";
import type {
  loadFlightControllerPublicationSource,
  narrowFlightControllerPublicationExtraction,
  toFlightControllerPublicationDraftProviderProduct,
} from "../flight-controller-publication";
import type { evaluateFlightControllerPublicationQuality } from "../flight-controller-publication-quality";
import type {
  loadFramePublicationSource,
  narrowFramePublicationExtraction,
  toFramePublicationDraftProviderProduct,
} from "../frame-publication";
import type {
  evaluateFramePublicationQuality,
} from "../frame-publication-quality";
import type {
  evaluateMotorPublicationQuality,
} from "../motor-publication-quality/evaluate-motor-publication-quality";
import type {
  loadMotorPublicationSource,
  narrowMotorPublicationExtraction,
  toMotorPublicationDraftProviderProduct,
} from "../motor-publication";
import type {
  loadPropellerPublicationReadinessDraftWithSource,
  prepareBatteryPublicationDraft,
  prepareEscPublicationDraft,
  prepareFlightControllerPublicationDraft,
  prepareFramePublicationDraft,
} from "../provider-publication-readiness";
import type {
  prepareMotorPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import type {
  evaluatePropellerPublicationQuality,
} from "../propeller-publication-quality";
import type {
  ProviderProductComponentPublicationEvaluationDependencies,
  ProviderProductComponentPublicationEvaluator,
} from "./provider-product-component-publication-evaluation-types";
import {
  createMotorPublicationVariantResolutionKey,
  resolveMotorPublicationConfirmedOverrides,
} from "../motor-publication/motor-publication-source";

type FrameLoadSource = (
  input: Pick<
    Parameters<typeof loadFramePublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadFramePublicationSource>;

type BatteryLoadSource = (
  input: Pick<
    Parameters<typeof loadBatteryPublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadBatteryPublicationSource>;

type EscLoadSource = (
  input: Pick<Parameters<typeof loadEscPublicationSource>[0], "providerProductId">,
) => ReturnType<typeof loadEscPublicationSource>;

type FlightControllerLoadSource = (
  input: Pick<
    Parameters<typeof loadFlightControllerPublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadFlightControllerPublicationSource>;

type MotorLoadSource = (
  input: Pick<
    Parameters<typeof loadMotorPublicationSource>[0],
    "providerProductId"
  >,
) => ReturnType<typeof loadMotorPublicationSource>;

type PropellerLoadDraftWithSource = (
  input: Omit<
    Parameters<
      typeof loadPropellerPublicationReadinessDraftWithSource
    >[0],
    "repository"
  >,
) => ReturnType<
  typeof loadPropellerPublicationReadinessDraftWithSource
>;

export type ProviderProductComponentPublicationEvaluatorDependencies =
  Readonly<{
    battery: Readonly<{
      loadSource: BatteryLoadSource;
      narrowExtraction: typeof narrowBatteryPublicationExtraction;
      toDraftProviderProduct:
        typeof toBatteryPublicationDraftProviderProduct;
      prepareDraft: typeof prepareBatteryPublicationDraft;
      evaluateQuality: typeof evaluateBatteryPublicationQuality;
    }>;
    esc: Readonly<{
      loadSource: EscLoadSource;
      narrowExtraction: typeof narrowEscPublicationExtraction;
      toDraftProviderProduct: typeof toEscPublicationDraftProviderProduct;
      prepareDraft: typeof prepareEscPublicationDraft;
      evaluateQuality: typeof evaluateEscPublicationQuality;
    }>;
    "flight-controller": Readonly<{
      loadSource: FlightControllerLoadSource;
      narrowExtraction: typeof narrowFlightControllerPublicationExtraction;
      toDraftProviderProduct:
        typeof toFlightControllerPublicationDraftProviderProduct;
      prepareDraft: typeof prepareFlightControllerPublicationDraft;
      evaluateQuality: typeof evaluateFlightControllerPublicationQuality;
    }>;
    frame: Readonly<{
      loadSource: FrameLoadSource;
      narrowExtraction: typeof narrowFramePublicationExtraction;
      toDraftProviderProduct:
        typeof toFramePublicationDraftProviderProduct;
      prepareDraft: typeof prepareFramePublicationDraft;
      evaluateQuality: typeof evaluateFramePublicationQuality;
    }>;
    motor: Readonly<{
      loadSource: MotorLoadSource;
      narrowExtraction: typeof narrowMotorPublicationExtraction;
      toDraftProviderProduct:
        typeof toMotorPublicationDraftProviderProduct;
      prepareDraft: typeof prepareMotorPublicationDraft;
      evaluateQuality: typeof evaluateMotorPublicationQuality;
    }>;
    propeller: Readonly<{
      loadDraftWithSource: PropellerLoadDraftWithSource;
      evaluateQuality: typeof evaluatePropellerPublicationQuality;
    }>;
  }>;

export function createProviderProductComponentPublicationEvaluators(
  dependencies: ProviderProductComponentPublicationEvaluatorDependencies,
): ProviderProductComponentPublicationEvaluationDependencies["evaluators"] {
  const battery: ProviderProductComponentPublicationEvaluator<"battery"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const source = await dependencies.battery.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction =
        dependencies.battery.narrowExtraction(source.extraction);
      const providerProduct =
        dependencies.battery.toDraftProviderProduct({
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        });
      const draft = dependencies.battery.prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependencies.battery.evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings:
          input.acknowledgedQualityWarnings,
      });

      return { category: "battery", draft, quality };
    };

  const esc: ProviderProductComponentPublicationEvaluator<"esc"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const source = await dependencies.esc.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = dependencies.esc.narrowExtraction(source.extraction);
      const providerProduct = dependencies.esc.toDraftProviderProduct({
        providerProduct: source.providerProduct,
        providerProductId: input.providerProductId,
      });
      const draft = dependencies.esc.prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependencies.esc.evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings: input.acknowledgedQualityWarnings,
      });
      return { category: "esc", draft, quality };
    };

  const flightController:
    ProviderProductComponentPublicationEvaluator<"flight-controller"> =
    async (request) => {
      const input = request.parsedForm.executionArguments.input;
      const dependency = dependencies["flight-controller"];
      const source = await dependency.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction = dependency.narrowExtraction(source.extraction);
      const providerProduct = dependency.toDraftProviderProduct({
        providerProduct: source.providerProduct,
        providerProductId: input.providerProductId,
      });
      const draft = dependency.prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependency.evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings: input.acknowledgedQualityWarnings,
      });
      return { category: "flight-controller", draft, quality };
    };

  const frame: ProviderProductComponentPublicationEvaluator<"frame"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const source = await dependencies.frame.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction =
        dependencies.frame.narrowExtraction(source.extraction);
      const providerProduct =
        dependencies.frame.toDraftProviderProduct({
          providerProduct: source.providerProduct,
          providerProductId: input.providerProductId,
        });
      const draft = dependencies.frame.prepareDraft({
        providerProduct,
        extraction,
        overrides: input.overrides,
      });
      const quality = dependencies.frame.evaluateQuality({
        providerTitle: source.providerProduct.title,
        reviewedCategory: draft.reviewedCategory,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings:
          input.acknowledgedQualityWarnings,
      });

      return { category: "frame", draft, quality };
    };

  const motor: ProviderProductComponentPublicationEvaluator<"motor"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const source = await dependencies.motor.loadSource({
        providerProductId: input.providerProductId,
      });
      const extraction =
        dependencies.motor.narrowExtraction(source.extraction);
      const providerProduct =
        dependencies.motor.toDraftProviderProduct(
          source.providerProduct,
        );
      const overrides = resolveMotorPublicationConfirmedOverrides({
        source,
        extraction,
        overrides: input.overrides,
        confirmations: input.humanConfirmations,
      });
      const draft = dependencies.motor.prepareDraft({
        providerProduct,
        extraction,
        overrides,
        confirmations: { identity: input.humanConfirmations?.identity ?? false },
      });
      const quality = dependencies.motor.evaluateQuality({
        providerTitle: source.providerProduct.title,
        classification: source.providerProduct.classification,
        draft,
        extraction,
        acknowledgedWarnings:
          input.acknowledgedQualityWarnings,
      });

      if (!source.structuredSource) {
        throw new Error("Motor publication source requires a structured source reference.");
      }

      return {
        category: "motor",
        draft,
        quality,
        technicalReference: {
          structuredSourceRevision: source.structuredSource.revision,
          variantResolutionKey: createMotorPublicationVariantResolutionKey(
            source.providerProduct.variantResolution,
          ),
        },
      };
    };

  const propeller:
    ProviderProductComponentPublicationEvaluator<"propeller"> =
    async (request) => {
      const input =
        request.parsedForm.executionArguments.input;
      const { source, draft } =
        await dependencies.propeller.loadDraftWithSource({
          providerProductId: input.providerProductId,
          overrides: input.overrides,
        });
      const quality = dependencies.propeller.evaluateQuality({
        providerTitle: source.providerProduct.title,
        reviewedCategory:
          source.providerProduct.reviewedCategory,
        draft,
        extraction: source.extraction,
        acknowledgedWarningCodes:
          input.acknowledgedQualityWarningCodes,
      });

      return { category: "propeller", draft, quality };
    };

  return Object.freeze({
    battery,
    esc,
    "flight-controller": flightController,
    frame,
    motor,
    propeller,
  });
}
