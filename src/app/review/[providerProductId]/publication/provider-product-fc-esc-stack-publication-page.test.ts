import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProviderProductPublicationUiState } from "../../../../server/provider-product-publication/provider-product-publication-ui-state";

const pageMocks = vi.hoisted(() => ({
  getRuntime: vi.fn(),
  getPublicationUiState: vi.fn(),
  stackWithdrawalAction: vi.fn(),
  componentWithdrawalAction: vi.fn(),
  withdrawalEnabled: true,
  republicationEnabled: false,
  getRepublicationPreparation: vi.fn(),
}));

vi.mock("../../../../server/frame-republication/index", () => ({
  createPostgresFrameRepublicationRepository: vi.fn(),
  getFrameRepublicationPreparation: pageMocks.getRepublicationPreparation,
  isFrameRepublicationUiEnabled: vi.fn(() => pageMocks.republicationEnabled),
}));

vi.mock("./provider-product-frame-republication-action", () => ({
  republishProviderProductFrameAction: vi.fn(),
}));

vi.mock("./provider-product-frame-republication-action-state", () => ({
  PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE: { status: "idle" },
}));

vi.mock("./provider-product-frame-republication-form", () => ({
  ProviderProductFrameRepublicationForm: () =>
    createElement("div", { "data-testid": "frame-republication-form" }),
}));

vi.mock(
  "../../../[locale]/builder/builder-component-detail",
  () => ({
    createBuilderComponentDetailPath: vi.fn(() => "/builder/component"),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-component-publication-action",
  () => ({
    PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE: {
      status: "idle",
    },
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-component-publication-withdrawal-action",
  () => ({
    PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE: {
      status: "idle",
    },
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-component-publication-evaluation",
  () => ({
    createPostgresProviderProductComponentPublicationEvaluationService: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-review-errors",
  () => ({
    ProviderProductReviewError: class ProviderProductReviewError extends Error {},
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-review-ui-access",
  () => ({
    ProviderProductReviewUiAccessError: class ProviderProductReviewUiAccessError extends Error {},
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-review-runtime",
  () => ({
    getProviderProductReviewRuntime: pageMocks.getRuntime,
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-fc-esc-stack-canonical-publication-action",
  () => ({
    publishProviderProductFcEscStackCanonicalAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-battery-structured-spec-source-action",
  () => ({
    saveProviderProductBatteryStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-fpv-camera-structured-spec-source-action",
  () => ({
    saveProviderProductFpvCameraStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-video-transmitter-structured-spec-source-action",
  () => ({
    saveProviderProductVideoTransmitterStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-video-antenna-structured-spec-source-action",
  () => ({
    saveProviderProductVideoAntennaStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-digital-vtx-system-structured-spec-source-action",
  () => ({
    saveProviderProductDigitalVtxSystemStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-radio-receiver-structured-spec-source-action",
  () => ({
    saveProviderProductRadioReceiverStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-gps-module-structured-spec-source-action",
  () => ({
    saveProviderProductGpsModuleStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-buzzer-structured-spec-source-action",
  () => ({
    saveProviderProductBuzzerStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/generic-component-publication/generic-component-publication-config",
  () => ({
    buildFieldDefinitions: vi.fn(() => []),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/generic-component-publication-configs/video-transmitter-config",
  () => ({
    VIDEO_TRANSMITTER_PUBLICATION_CONFIG: {
      category: "video-transmitter",
      categoryDisplayName: "émetteur vidéo",
      specificationFields: [],
    },
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/generic-component-publication-configs/video-antenna-config",
  () => ({
    VIDEO_ANTENNA_PUBLICATION_CONFIG: {
      category: "video-antenna",
      categoryDisplayName: "antenne vidéo",
      specificationFields: [],
    },
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/generic-component-publication-configs/digital-vtx-system-config",
  () => ({
    DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG: {
      category: "digital-vtx-system",
      categoryDisplayName: "système vidéo numérique",
      specificationFields: [],
    },
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/generic-component-publication-configs/radio-receiver-config",
  () => ({
    RADIO_RECEIVER_PUBLICATION_CONFIG: {
      category: "radio-receiver",
      categoryDisplayName: "récepteur radio",
      specificationFields: [],
    },
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/generic-component-publication-configs/gps-module-config",
  () => ({
    GPS_MODULE_PUBLICATION_CONFIG: {
      category: "gps-module",
      categoryDisplayName: "module GPS",
      specificationFields: [],
    },
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/generic-component-publication-configs/buzzer-config",
  () => ({
    BUZZER_PUBLICATION_CONFIG: {
      category: "buzzer",
      categoryDisplayName: "buzzer",
      specificationFields: [],
    },
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-frame-structured-spec-source-action",
  () => ({
    saveProviderProductFrameStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-propeller-structured-spec-source-action",
  () => ({
    saveProviderProductPropellerStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-motor-structured-spec-source-action",
  () => ({
    saveProviderProductMotorStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-flight-controller-structured-spec-source-action",
  () => ({
    saveProviderProductFlightControllerStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-esc-structured-spec-source-action",
  () => ({
    saveProviderProductEscStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-fc-esc-stack-structured-spec-source-action",
  () => ({
    saveProviderProductFcEscStackStructuredSpecSourceAction: vi.fn(),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-fc-esc-stack-publication-draft",
  () => ({
    resolveProviderProductFcEscStackPublicationDraft: vi.fn(() => ({
      kind: "unavailable",
      reason: "non-stack-spec-extraction",
      issues: [],
    })),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-fc-esc-stack-publication-withdrawal-action",
  () => ({
    withdrawProviderProductFcEscStackPublicationAction:
      pageMocks.stackWithdrawalAction,
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock("./provider-product-component-publication-withdrawal-action", () => ({
  submitProviderProductComponentPublicationWithdrawalAction:
    pageMocks.componentWithdrawalAction,
}));

vi.mock("./provider-product-fc-esc-stack-canonical-publication-form", () => ({
  ProviderProductFcEscStackCanonicalPublicationForm: () =>
    createElement("div", { "data-testid": "canonical-stack-form" }, "canonical-stack-form"),
}));

vi.mock(
  "./provider-product-battery-structured-spec-source-form",
  () => ({
    ProviderProductBatteryStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-battery-source-form" },
        "structured-battery-source-form",
      ),
  }),
);

vi.mock(
  "./provider-product-fpv-camera-structured-spec-source-form",
  () => ({
    ProviderProductFpvCameraStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-fpv-camera-source-form" },
        "structured-fpv-camera-source-form",
      ),
  }),
);

vi.mock(
  "./generic-structured-spec-source-form",
  () => ({
    GenericStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-video-transmitter-source-form" },
        "structured-video-transmitter-source-form",
      ),
  }),
);

vi.mock(
  "./provider-product-frame-structured-spec-source-form",
  () => ({
    ProviderProductFrameStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-frame-source-form" },
        "structured-frame-source-form",
      ),
  }),
);

vi.mock(
  "./provider-product-propeller-structured-spec-source-form",
  () => ({
    ProviderProductPropellerStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-propeller-source-form" },
        "structured-propeller-source-form",
      ),
  }),
);

vi.mock(
  "./provider-product-motor-structured-spec-source-form",
  () => ({
    ProviderProductMotorStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-motor-source-form" },
        "structured-motor-source-form",
      ),
  }),
);

vi.mock(
  "./provider-product-flight-controller-structured-spec-source-form",
  () => ({
    ProviderProductFlightControllerStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-flight-controller-source-form" },
        "structured-flight-controller-source-form",
      ),
  }),
);

vi.mock(
  "./provider-product-esc-structured-spec-source-form",
  () => ({
    ProviderProductEscStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-esc-source-form" },
        "structured-esc-source-form",
      ),
  }),
);

vi.mock(
  "./provider-product-fc-esc-stack-structured-spec-source-form",
  () => ({
    ProviderProductFcEscStackStructuredSpecSourceForm: () =>
      createElement(
        "div",
        { "data-testid": "structured-stack-source-form" },
        "structured-stack-source-form",
      ),
  }),
);

vi.mock("./provider-product-component-publication-withdrawal-form", () => ({
  ProviderProductComponentPublicationWithdrawalForm: ({
    category,
  }: {
    category: string;
  }) =>
    createElement(
      "div",
      { "data-testid": "historical-component-publication" },
      `historical-${category}`,
    ),
}));

vi.mock(
  "@/server/provider-product-publication/provider-product-publication-ui-access",
  () => ({
    canUseProviderProductWithdrawalUi: () => pageMocks.withdrawalEnabled,
    isProviderProductPublicationUiEnabled: () => true,
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock("./provider-product-component-publication-action", () => ({
  submitProviderProductComponentPublicationAction: vi.fn(),
}));

vi.mock(
  "./provider-product-component-publication-initial-evaluation-error",
  () => ({
    resolveBatteryInitialPublicationEvaluationFailure: vi.fn(),
    resolveFpvCameraInitialPublicationEvaluationFailure: vi.fn(),
    resolveEscInitialPublicationEvaluationFailure: vi.fn(),
    resolveFlightControllerInitialPublicationEvaluationFailure: vi.fn(),
    resolveFrameInitialPublicationEvaluationFailure: vi.fn(),
    resolveMotorInitialPublicationEvaluationFailure: vi.fn(),
    resolvePropellerInitialPublicationEvaluationFailure: vi.fn(),
  }),
);

vi.mock("./provider-product-component-publication-page-routing", () => ({
  canRenderFramePublicationWithdrawal: vi.fn(() => false),
  canRenderGenericPublicationWithdrawal: vi.fn(
    (input: {
      category: string;
      publicationStatus: string;
      publicComponentId: string | null;
      publicComponentCategory: string | null;
    }) =>
      input.publicationStatus === "published" &&
      input.publicComponentId !== null &&
      input.publicComponentCategory === input.category,
  ),
  resolveProviderProductPublicationAvailability: vi.fn(() => ({
    kind: "source-missing",
    message: "La source technique structurée est manquante ou ne possède pas de révision courante.",
  })),
  resolveProviderProductPublicationPageRoute: vi.fn(() => null),
}));

vi.mock("./provider-product-battery-publication-form", () => ({
  ProviderProductBatteryPublicationForm: () => createElement("div"),
}));
vi.mock("./provider-product-battery-publication", () => ({
  loadInitialBatteryPublicationEvaluation: vi.fn(),
}));
vi.mock("./provider-product-fpv-camera-publication-form", () => ({
  ProviderProductFpvCameraPublicationForm: () => createElement("div"),
}));
vi.mock("./provider-product-fpv-camera-publication", () => ({
  loadInitialFpvCameraPublicationEvaluation: vi.fn(),
}));
vi.mock("./generic-component-publication-form", () => ({
  GenericComponentPublicationForm: () => createElement("div"),
}));
vi.mock("./generic-component-publication-initial-evaluation", () => ({
  loadInitialGenericPublicationEvaluation: vi.fn(),
  resolveGenericStructuredSpecDraftFromEvaluation: vi.fn(() => null),
}));
vi.mock("./provider-product-esc-publication-form", () => ({
  ProviderProductEscPublicationForm: () => createElement("div"),
}));
vi.mock("./provider-product-esc-publication", () => ({
  loadInitialEscPublicationEvaluation: vi.fn(),
}));
vi.mock("./provider-product-flight-controller-publication-form", () => ({
  ProviderProductFlightControllerPublicationForm: () => createElement("div"),
}));
vi.mock("./provider-product-flight-controller-publication", () => ({
  loadInitialFlightControllerPublicationEvaluation: vi.fn(),
}));
vi.mock("./provider-product-frame-publication-form", () => ({
  ProviderProductFramePublicationForm: () => createElement("div"),
}));
vi.mock("./provider-product-frame-publication", () => ({
  loadInitialFramePublicationEvaluation: vi.fn(),
}));
vi.mock("./provider-product-motor-publication-form", () => ({
  ProviderProductMotorPublicationForm: () => createElement("div"),
}));
vi.mock("./provider-product-motor-publication", () => ({
  loadInitialMotorPublicationEvaluation: vi.fn(),
}));
vi.mock("./provider-product-propeller-publication-form", () => ({
  ProviderProductPropellerPublicationForm: () => createElement("div"),
}));
vi.mock("./provider-product-propeller-publication", () => ({
  loadInitialPropellerPublicationEvaluation: vi.fn(),
}));

vi.mock(
  "@/lib/market/market-server",
  () => ({
    getReviewMarketCountryCode: vi.fn().mockResolvedValue("FR"),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/server/provider-product-review/provider-product-review",
  () => ({
    getProviderProductReviewProduct: vi.fn().mockResolvedValue({
      classification: {
        category: "unknown",
      },
      specExtraction: null,
      reviewedCategory: null,
      marketOffer: null,
    }),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

vi.mock(
  "@/app/review/provider-product-review-ui",
  () => ({
    createReviewMarketOfferViewModel: () => ({
      marketLabel: "France",
      priceLabel: "Prix indisponible",
      purchaseUrl: null,
      affiliateUrl: null,
      availabilityLabel: "Indisponible",
    }),
  }),
  // @ts-expect-error Vitest supports virtual module mocks at runtime.
  { virtual: true },
);

import ProviderPublicationDraftPage from "./page";

const providerProductId = "provider-stack-1";

const publicationBase = {
  kind: "publication" as const,
  publicationId: "publication-1",
  publicationStatus: "published" as const,
  publicComponentId: null,
  publicComponentSlug: null,
  publicComponentCategorySlug: null,
};

function publication(
  fcEscStackPublication: Extract<
    ProviderProductPublicationUiState,
    { kind: "publication" }
  >["fcEscStackPublication"],
): ProviderProductPublicationUiState {
  return { ...publicationBase, fcEscStackPublication };
}

function publishedStackState(): ProviderProductPublicationUiState {
  return publication({
    state: "published",
    publicationId: "publication-1",
    publicBundleId: "bundle-1",
    bundleType: "fc-esc-stack",
    slug: "stack-1",
    publicationStatus: "published",
    bundleCatalogStatus: "active",
  });
}

async function renderPage(
  publicationState: ProviderProductPublicationUiState,
) {
  pageMocks.getPublicationUiState.mockResolvedValueOnce(publicationState);

  const element = await ProviderPublicationDraftPage({
    params: Promise.resolve({ providerProductId }),
  });

  return renderToStaticMarkup(element);
}

beforeEach(() => {
  pageMocks.getRuntime.mockReset();
  pageMocks.getRuntime.mockReturnValue({
    publicationReadModel: {
      getPublicationUiState: pageMocks.getPublicationUiState,
    },
  });
  pageMocks.getPublicationUiState.mockReset();
  pageMocks.stackWithdrawalAction.mockReset();
  pageMocks.componentWithdrawalAction.mockReset();
  pageMocks.withdrawalEnabled = true;
  pageMocks.republicationEnabled = false;
  pageMocks.getRepublicationPreparation.mockReset();
  pageMocks.getRepublicationPreparation.mockResolvedValue({ eligible: true });
});

describe("FC ESC Stack publication page", () => {
  it("keeps the historical component path for a component target", async () => {
    const html = await renderPage({
      ...publicationBase,
      publicComponentId: "component-1",
      publicComponentSlug: "component-1",
      publicComponentCategorySlug: "esc",
      fcEscStackPublication: {
        state: "conflict",
        reason: "component-target",
      },
    });

    expect(html).toContain('data-testid="historical-component-publication"');
    expect(html).not.toContain("Publication FC + ESC Stack");
    expect(html).not.toContain("stack-withdrawal-form");
    expect(pageMocks.stackWithdrawalAction).not.toHaveBeenCalled();
    expect(pageMocks.componentWithdrawalAction).not.toHaveBeenCalled();
  });

  it("renders the published stack and its withdrawal form", async () => {
    const html = await renderPage(publishedStackState());

    expect(html).toContain("Stack publiée");
    expect(html).toContain("Slug public : stack-1");
    expect(html).toContain("Retirer la publication stack");
    expect(html).not.toContain("historical-component-publication");
    expect(pageMocks.stackWithdrawalAction).not.toHaveBeenCalled();
    expect(pageMocks.getPublicationUiState).toHaveBeenCalledOnce();
    expect(pageMocks.getPublicationUiState).toHaveBeenCalledWith({
      providerProductId,
    });
  });

  it("hides the stack withdrawal form when withdrawal is disabled", async () => {
    pageMocks.withdrawalEnabled = false;

    const html = await renderPage(publishedStackState());

    expect(html).toContain(
      "Le retrait des publications fournisseur est désactivé.",
    );
    expect(html).not.toContain("Retirer la publication stack");
    expect(pageMocks.stackWithdrawalAction).not.toHaveBeenCalled();
  });

  it("renders withdrawn history without either stack form", async () => {
    const html = await renderPage(
      publication({
        state: "withdrawn",
        publicationId: "publication-1",
        publicBundleId: "bundle-1",
        bundleType: "fc-esc-stack",
        slug: "stack-1",
        publicationStatus: "withdrawn",
        bundleCatalogStatus: "withdrawn",
        withdrawnAt: "2026-07-23T10:00:00.000Z",
      }),
    );

    expect(html).toContain("Publication retirée");
    expect(html).toContain('dateTime="2026-07-23T10:00:00.000Z"');
    expect(html).not.toContain("Retirer la publication stack");
    expect(html).not.toContain("Publier");
    expect(html).not.toContain("historical-component-publication");
  });

  it.each(["multiple-targets", "inconsistent-status"] as const)(
    "blocks the %s stack conflict",
    async (reason) => {
      const html = await renderPage(
        publication({ state: "conflict", reason }),
      );

      expect(html).toContain('role="alert"');
      expect(html).toContain("Aucune action");
      expect(html).not.toContain("Retirer la publication stack");
      expect(html).not.toContain("historical-component-publication");
      expect(pageMocks.stackWithdrawalAction).not.toHaveBeenCalled();
      expect(pageMocks.componentWithdrawalAction).not.toHaveBeenCalled();
    },
  );

  it("keeps an absent publication neutral without fabricating stack data", async () => {
    const html = await renderPage({
      kind: "none",
      fcEscStackPublication: { state: "not-published" },
    });

    expect(html).toContain("Brouillon non disponible");
    expect(html).not.toContain("Retirer la publication stack");
    expect(html).not.toContain("Publier");
    expect(pageMocks.stackWithdrawalAction).not.toHaveBeenCalled();
    expect(pageMocks.componentWithdrawalAction).not.toHaveBeenCalled();
    expect(pageMocks.getPublicationUiState).toHaveBeenCalledOnce();
  });

  it("renders controlled Frame republication only when its dedicated flag is enabled", async () => {
    pageMocks.republicationEnabled = true;
    pageMocks.getRuntime.mockReturnValue({
      databaseUrl: "postgres://local",
      sql: {},
      publicationReadModel: {
        getPublicationUiState: pageMocks.getPublicationUiState,
      },
    });
    const html = await renderPage({
      kind: "publication",
      publicationId: "publication-frame-1",
      publicationStatus: "withdrawn",
      publicComponentId: "component-frame-1",
      publicComponentSlug: "old-frame",
      publicComponentCategorySlug: "frame",
      fcEscStackPublication: { state: "conflict", reason: "component-target" },
    });

    expect(html).toContain('data-testid="frame-republication-form"');
    expect(pageMocks.getRepublicationPreparation).toHaveBeenCalledWith(
      expect.objectContaining({ providerProductId }),
    );
  });
});
