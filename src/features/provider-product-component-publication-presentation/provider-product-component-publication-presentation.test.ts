import { describe, expect, expectTypeOf, it } from "vitest";
import type {
  AvailableComponentPublicationCategory,
} from "../../server/component-publication-registry";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../../server/provider-product-component-publication-form";
import type {
  ProviderProductComponentPublicationActionState,
  ProviderProductComponentPublicationPreviewActionState,
  ProviderProductComponentPublishedActionState,
} from "../../server/provider-product-component-publication-action";
import {
  prepareBatteryPublicationDraft,
  prepareEscPublicationDraft,
  prepareFlightControllerPublicationDraft,
  prepareFramePublicationDraft,
  preparePropellerPublicationDraft,
} from "../../server/provider-publication-readiness";
import {
  prepareMotorPublicationDraft,
} from "../../server/provider-publication-readiness/motor-publication-draft";
import {
  presentProviderProductComponentPublicationActionState,
} from "./provider-product-component-publication-presentation";
import type {
  ProviderProductComponentPublicationHiddenPresentation,
  ProviderProductComponentPublicationPresentation,
  ProviderProductComponentPublicationPreviewPresentation,
  ProviderProductComponentPublicationPublishedPresentation,
} from "./provider-product-component-publication-presentation-types";

const frameParsedForm = {
  category: "frame",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-product-frame",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"frame">;

const batteryParsedForm = {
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
} satisfies ParsedProviderProductComponentPublicationFormFor<"battery">;

const escParsedForm = {
  category: "esc", intent: "preview", confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-product-esc",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"esc">;

const flightControllerParsedForm = {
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
} satisfies ParsedProviderProductComponentPublicationFormFor<"flight-controller">;

const motorParsedForm = {
  category: "motor",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-product-motor",
      overrides: {},
      acknowledgedQualityWarnings: [],
      note: "review note",
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"motor">;

const propellerParsedForm = {
  category: "propeller",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-product-propeller",
      overrides: {},
      acknowledgedQualityWarningCodes: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"propeller">;

const frameResult = {
  providerProductId: "provider-product-frame",
  publicComponentId: "component-frame",
  publicationId: "publication-frame",
  category: "frame",
  slug: "frame-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies Extract<
  ProviderProductComponentPublishedActionState,
  { category: "frame" }
>["result"];

const batteryResult = {
  providerProductId: "provider-product-battery",
  publicComponentId: "component-battery",
  publicationId: "publication-battery",
  category: "battery",
  slug: "battery-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies Extract<
  ProviderProductComponentPublishedActionState,
  { category: "battery" }
>["result"];

const escResult = {
  providerProductId: "provider-product-esc",
  publicComponentId: "component-esc",
  publicationId: "publication-esc",
  category: "esc",
  slug: "esc-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies Extract<
  ProviderProductComponentPublishedActionState,
  { category: "esc" }
>["result"];

const flightControllerResult = {
  providerProductId: "provider-product-fc",
  publicComponentId: "component-fc",
  publicationId: "publication-fc",
  category: "flight-controller",
  slug: "flight-controller-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies Extract<
  ProviderProductComponentPublishedActionState,
  { category: "flight-controller" }
>["result"];

const motorResult = {
  providerProductId: "provider-product-motor",
  publicComponentId: "component-motor",
  publicationId: "publication-motor",
  category: "motor",
  slug: "motor-slug",
  publicationStatus: "published",
  componentCatalogStatus: "active",
  acknowledgedWarningCodes: [],
  changed: true,
} satisfies Extract<
  ProviderProductComponentPublishedActionState,
  { category: "motor" }
>["result"];

const propellerResult = {
  providerProductId: "provider-product-propeller",
  publicComponentId: "component-propeller",
  publicComponentSlug: "propeller-slug",
  publicationId: "publication-propeller",
  publicationStatus: "published",
} satisfies Extract<
  ProviderProductComponentPublishedActionState,
  { category: "propeller" }
>["result"];

const frameEvaluation = {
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
} satisfies Extract<
  ProviderProductComponentPublicationPreviewActionState,
  { category: "frame" }
>["evaluation"];

const batteryEvaluation = {
  category: "battery",
  draft: prepareBatteryPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-battery",
      reviewStatus: "approved",
      reviewedCategory: "battery",
      title: "ByFPV Battery",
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
} satisfies Extract<
  ProviderProductComponentPublicationPreviewActionState,
  { category: "battery" }
>["evaluation"];

const escEvaluation = {
  category: "esc",
  draft: prepareEscPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-esc",
      reviewStatus: "approved",
      reviewedCategory: "esc",
      title: "ByFPV ESC",
      imageUrl: null,
    },
    extraction: null,
  }),
  quality: {
    blockers: [], warnings: [], acknowledgedWarnings: [],
    unacknowledgedWarnings: [], staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  },
} satisfies Extract<
  ProviderProductComponentPublicationPreviewActionState,
  { category: "esc" }
>["evaluation"];

const flightControllerEvaluation = {
  category: "flight-controller",
  draft: prepareFlightControllerPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-fc",
      reviewStatus: "approved",
      reviewedCategory: "flight-controller",
      title: "ByFPV Flight Controller",
      imageUrl: null,
    },
    extraction: null,
  }),
  quality: {
    blockers: [], warnings: [], acknowledgedWarnings: [],
    unacknowledgedWarnings: [], staleAcknowledgements: [],
    canProceedToPublicationValidation: false,
  },
} satisfies Extract<
  ProviderProductComponentPublicationPreviewActionState,
  { category: "flight-controller" }
>["evaluation"];

const motorEvaluation = {
  category: "motor",
  draft: prepareMotorPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-motor",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "ByFPV Motor",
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
  technicalReference: {
    structuredSourceRevision: 4,
    variantResolutionKey: "variant-resolution:unavailable",
  },
} satisfies Extract<
  ProviderProductComponentPublicationPreviewActionState,
  { category: "motor" }
>["evaluation"];

const propellerEvaluation = {
  category: "propeller",
  draft: preparePropellerPublicationDraft({
    providerProduct: {
      id: "provider-product-propeller",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "ByFPV Propeller",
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
} satisfies Extract<
  ProviderProductComponentPublicationPreviewActionState,
  { category: "propeller" }
>["evaluation"];

const framePreviewState = {
  kind: "validated-preview",
  category: "frame",
  parsedForm: frameParsedForm,
  evaluation: frameEvaluation,
} satisfies ProviderProductComponentPublicationActionState;

const batteryPreviewState = {
  kind: "validated-preview",
  category: "battery",
  parsedForm: batteryParsedForm,
  evaluation: batteryEvaluation,
} satisfies ProviderProductComponentPublicationActionState;

const escPreviewState = {
  kind: "validated-preview", category: "esc",
  parsedForm: escParsedForm, evaluation: escEvaluation,
} satisfies ProviderProductComponentPublicationActionState;

const flightControllerPreviewState = {
  kind: "validated-preview",
  category: "flight-controller",
  parsedForm: flightControllerParsedForm,
  evaluation: flightControllerEvaluation,
} satisfies ProviderProductComponentPublicationActionState;

const motorPreviewState = {
  kind: "validated-preview",
  category: "motor",
  parsedForm: motorParsedForm,
  evaluation: motorEvaluation,
  technicalReference: motorEvaluation.technicalReference,
  humanConfirmations: { identity: false, specifications: false },
} satisfies ProviderProductComponentPublicationActionState;

const propellerPreviewState = {
  kind: "validated-preview",
  category: "propeller",
  parsedForm: propellerParsedForm,
  evaluation: propellerEvaluation,
} satisfies ProviderProductComponentPublicationActionState;

const framePublishedState = {
  kind: "published",
  category: "frame",
  result: frameResult,
} satisfies ProviderProductComponentPublicationActionState;

const batteryPublishedState = {
  kind: "published",
  category: "battery",
  result: batteryResult,
} satisfies ProviderProductComponentPublicationActionState;

const escPublishedState = {
  kind: "published", category: "esc", result: escResult,
} satisfies ProviderProductComponentPublicationActionState;

const flightControllerPublishedState = {
  kind: "published",
  category: "flight-controller",
  result: flightControllerResult,
} satisfies ProviderProductComponentPublicationActionState;

const motorPublishedState = {
  kind: "published",
  category: "motor",
  result: motorResult,
} satisfies ProviderProductComponentPublicationActionState;

const propellerPublishedState = {
  kind: "published",
  category: "propeller",
  result: propellerResult,
} satisfies ProviderProductComponentPublicationActionState;

describe("presentation types", () => {
  it("keeps the exact available category union", () => {
    expectTypeOf<AvailableComponentPublicationCategory>().toEqualTypeOf<
      | "frame"
      | "motor"
      | "propeller"
      | "battery"
      | "fpv-camera"
      | "video-transmitter"
      | "video-antenna"
      | "digital-vtx-system"
      | "radio-receiver"
      | "gps-module"
      | "buzzer"
      | "esc"
      | "flight-controller"
    >();
  });

  it("keeps battery preview and publication contracts correlated", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewPresentation,
        { category: "battery" }
      >["parsedForm"]
    >().toEqualTypeOf<
      ParsedProviderProductComponentPublicationFormFor<"battery">
    >();
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPublishedPresentation,
        { category: "battery" }
      >["result"]
    >().toEqualTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "battery" }
      >["result"]
    >();
  });

  it("defines a hidden model without action or error data", () => {
    expectTypeOf<ProviderProductComponentPublicationHiddenPresentation>()
      .toEqualTypeOf<Readonly<{ kind: "hidden" }>>();
    expectTypeOf<
      ProviderProductComponentPublicationPresentation extends Error
        ? true
        : false
    >().toEqualTypeOf<false>();
  });

  it("keeps the exact frame parsed form in preview", () => {
    type FramePreview = Extract<
      ProviderProductComponentPublicationPreviewPresentation,
      { category: "frame" }
    >;
    expectTypeOf<FramePreview["parsedForm"]>().toEqualTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewActionState,
        { category: "frame" }
      >["parsedForm"]
    >();
    type ExecutionArguments =
      FramePreview["parsedForm"]["executionArguments"];
    expectTypeOf<"repository" extends keyof ExecutionArguments ? true : false>()
      .toEqualTypeOf<false>();
    expectTypeOf<"clock" extends keyof ExecutionArguments ? true : false>()
      .toEqualTypeOf<false>();
  });

  it("keeps the exact motor parsed form in preview", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewPresentation,
        { category: "motor" }
      >["parsedForm"]
    >().toEqualTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewActionState,
        { category: "motor" }
      >["parsedForm"]
    >();
  });

  it("keeps the exact propeller parsed form in preview", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewPresentation,
        { category: "propeller" }
      >["parsedForm"]
    >().toEqualTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewActionState,
        { category: "propeller" }
      >["parsedForm"]
    >();
  });

  it("keeps the exact frame result in published presentation", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPublishedPresentation,
        { category: "frame" }
      >["result"]
    >().toEqualTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "frame" }
      >["result"]
    >();
  });

  it("keeps the exact motor result in published presentation", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPublishedPresentation,
        { category: "motor" }
      >["result"]
    >().toEqualTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "motor" }
      >["result"]
    >();
  });

  it("keeps the exact propeller result without adding changed", () => {
    type PropellerResult = Extract<
      ProviderProductComponentPublicationPublishedPresentation,
      { category: "propeller" }
    >["result"];
    expectTypeOf<PropellerResult>().toEqualTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "propeller" }
      >["result"]
    >();
    expectTypeOf<"changed" extends keyof PropellerResult ? true : false>()
      .toEqualTypeOf<false>();
  });
});

describe("presentation mapping", () => {
  it("maps flight controller preview and published states", () => {
    expect(
      presentProviderProductComponentPublicationActionState(
        flightControllerPreviewState,
      ),
    ).toMatchObject({
      kind: "preview",
      category: "flight-controller",
      parsedForm: flightControllerParsedForm,
    });
    expect(
      presentProviderProductComponentPublicationActionState(
        flightControllerPublishedState,
      ),
    ).toMatchObject({
      kind: "published",
      category: "flight-controller",
      publicHref:
        "/builder/components/flight-controller/flight-controller-slug",
      result: flightControllerResult,
    });
  });

  it("maps esc preview and publication through non-React presentation", () => {
    expect(
      presentProviderProductComponentPublicationActionState(escPreviewState),
    ).toMatchObject({
      kind: "preview", category: "esc", parsedForm: escParsedForm,
    });
    expect(
      presentProviderProductComponentPublicationActionState(escPublishedState),
    ).toMatchObject({
      kind: "published", category: "esc",
      publicHref: "/builder/components/esc/esc-slug", result: escResult,
    });
  });

  it("maps battery preview and publication without exposing evaluation internals", () => {
    const preview =
      presentProviderProductComponentPublicationActionState(
        batteryPreviewState,
      );
    const published =
      presentProviderProductComponentPublicationActionState(
        batteryPublishedState,
      );

    expect(preview).toMatchObject({
      kind: "preview",
      category: "battery",
      parsedForm: batteryParsedForm,
    });
    expect(preview).not.toHaveProperty("evaluation");
    expect(published).toMatchObject({
      kind: "published",
      category: "battery",
      publicHref: "/builder/components/battery/battery-slug",
      result: batteryResult,
    });
  });

  it("maps idle to hidden", () => {
    expect(
      presentProviderProductComponentPublicationActionState({ kind: "idle" }),
    ).toEqual({ kind: "hidden" });
  });

  it("maps a frame preview without claiming publication", () => {
    expect(
      presentProviderProductComponentPublicationActionState(framePreviewState),
    ).toMatchObject({
      kind: "preview",
      category: "frame",
      title: "Formulaire validé",
    });
  });

  it("maps a motor preview", () => {
    expect(
      presentProviderProductComponentPublicationActionState(motorPreviewState),
    ).toMatchObject({ kind: "preview", category: "motor" });
  });

  it("maps a propeller preview", () => {
    expect(
      presentProviderProductComponentPublicationActionState(
        propellerPreviewState,
      ),
    ).toMatchObject({ kind: "preview", category: "propeller" });
  });

  it("preserves parsedForm by identity", () => {
    const presentation =
      presentProviderProductComponentPublicationActionState(framePreviewState);

    expect(
      presentation.kind === "preview" ? presentation.parsedForm : null,
    ).toBe(frameParsedForm);
  });

  it("maps a frame publication", () => {
    expect(
      presentProviderProductComponentPublicationActionState(
        framePublishedState,
      ),
    ).toMatchObject({
      kind: "published",
      category: "frame",
      title: "Publication enregistrée",
    });
  });

  it("maps a motor publication", () => {
    expect(
      presentProviderProductComponentPublicationActionState(
        motorPublishedState,
      ),
    ).toMatchObject({ kind: "published", category: "motor" });
  });

  it("maps a propeller publication without common changed semantics", () => {
    const presentation =
      presentProviderProductComponentPublicationActionState(
        propellerPublishedState,
      );

    expect(presentation).toMatchObject({
      kind: "published",
      category: "propeller",
    });
    expect(presentation).not.toHaveProperty("changed");
  });

  it("preserves the historical result by identity", () => {
    const presentation =
      presentProviderProductComponentPublicationActionState(
        motorPublishedState,
      );

    expect(
      presentation.kind === "published" ? presentation.result : null,
    ).toBe(motorResult);
  });

  it("builds the frame public link from result.slug", () => {
    const presentation =
      presentProviderProductComponentPublicationActionState(
        framePublishedState,
      );

    expect(
      presentation.kind === "published" ? presentation.publicHref : null,
    ).toBe("/builder/components/frame/frame-slug");
  });

  it("builds the motor public link from result.slug", () => {
    const presentation =
      presentProviderProductComponentPublicationActionState(
        motorPublishedState,
      );

    expect(
      presentation.kind === "published" ? presentation.publicHref : null,
    ).toBe("/builder/components/motor/motor-slug");
  });

  it("builds the propeller link from result.publicComponentSlug", () => {
    const presentation =
      presentProviderProductComponentPublicationActionState(
        propellerPublishedState,
      );

    expect(
      presentation.kind === "published" ? presentation.publicHref : null,
    ).toBe("/builder/components/propeller/propeller-slug");
  });

  it("preserves safe error data without returning an Error", () => {
    const presentation =
      presentProviderProductComponentPublicationActionState({
        kind: "error",
        category: "frame",
        code: "slug-conflict",
        message: "Un composant public utilise déjà ce slug.",
        issues: [],
      });

    expect(presentation).toEqual({
      kind: "error",
      category: "frame",
      title: "Publication impossible",
      code: "slug-conflict",
      message: "Un composant public utilise déjà ce slug.",
      issues: [],
    });
    expect(presentation).not.toBeInstanceOf(Error);
    expect(presentation).not.toHaveProperty("stack");
    expect(presentation).not.toHaveProperty("cause");
  });

  it("preserves issues by identity without mutating them", () => {
    const issues = Object.freeze([
      Object.freeze({
        field: "slug",
        code: "invalid-value",
        message: "Valeur invalide.",
      }),
    ]);
    const presentation =
      presentProviderProductComponentPublicationActionState({
        kind: "error",
        code: "invalid-form-data",
        message: "Formulaire invalide.",
        issues,
      });

    expect(presentation.kind === "error" ? presentation.issues : null).toBe(
      issues,
    );
    expect(issues).toEqual([
      {
        field: "slug",
        code: "invalid-value",
        message: "Valeur invalide.",
      },
    ]);
  });
});
