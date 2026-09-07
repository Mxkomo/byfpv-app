import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  presentProviderProductComponentPublicationActionState,
} from "../../../../features/provider-product-component-publication-presentation/provider-product-component-publication-presentation";
import {
  createProviderProductComponentPublicationEvaluationService,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
  ProviderProductComponentPublicationEvaluator,
} from "../../../../server/provider-product-component-publication-evaluation/provider-product-component-publication-evaluation-types";
import type {
  DraftField,
} from "../../../../server/provider-publication-readiness";
import {
  getPropellerPublicationPageMode,
} from "./provider-publication-draft-ui";
import {
  canRenderGenericPublicationWithdrawal,
  canRenderFramePublicationWithdrawal,
  resolveProviderProductPublicationAvailability,
  resolveProviderProductPublicationPageCategory,
  resolveProviderProductPublicationPageRoute,
} from "./provider-product-component-publication-page-routing";
import {
  createInitialMotorPublicationParsedForm,
  loadInitialMotorPublicationEvaluation,
} from "./provider-product-motor-publication";

const pageSource = readFileSync(
  "src/app/review/[providerProductId]/publication/page.tsx",
  "utf8",
);
const reviewPageSource = readFileSync(
  "src/app/review/[providerProductId]/page.tsx",
  "utf8",
);
const propellerFormSource = readFileSync(
  "src/app/review/[providerProductId]/publication/provider-product-propeller-publication-form.tsx",
  "utf8",
);
const genericWithdrawalFormSource = readFileSync(
  "src/app/review/[providerProductId]/publication/provider-product-component-publication-withdrawal-form.tsx",
  "utf8",
);
const historicalPropellerWithdrawalFormSource = readFileSync(
  "src/app/review/[providerProductId]/publication/publication-withdrawal-form.tsx",
  "utf8",
);
const historicalPropellerActionsSource = readFileSync(
  "src/app/review/[providerProductId]/publication/actions.ts",
  "utf8",
);

function missingMotorDraftField<T>(): DraftField<T> {
  return { status: "missing", source: "missing" };
}

const initialMotorEvaluation = {
  category: "motor",
  draft: {
    providerProductId: "provider-motor",
    category: "motor",
    reviewedCategory: "motor",
    identity: {
      brand: missingMotorDraftField<string>(),
      model: missingMotorDraftField<string>(),
      slug: missingMotorDraftField<string>(),
      description: missingMotorDraftField<string | null>(),
      imageUrl: missingMotorDraftField<string | null>(),
    },
    specifications: {
      stator_width_mm: missingMotorDraftField<number>(),
      stator_height_mm: missingMotorDraftField<number>(),
      kv: missingMotorDraftField<number>(),
      mount_pattern_mm: missingMotorDraftField<string>(),
      propeller_mount_type: missingMotorDraftField<string>(),
      shaft_diameter_mm: missingMotorDraftField<number>(),
      motor_weight_grams: missingMotorDraftField<number>(),
      min_battery_cells: missingMotorDraftField<number>(),
      max_battery_cells: missingMotorDraftField<number>(),
    },
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: {
      status: "incomplete",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    },
  },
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
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"motor">;

function createInitialMotorEvaluationService() {
  const motor = vi.fn<
    ProviderProductComponentPublicationEvaluator<"motor">
  >();
  motor.mockResolvedValue(initialMotorEvaluation);
  const battery:
    ProviderProductComponentPublicationEvaluator<"battery"> =
    async () => {
      throw new Error("Unexpected battery evaluation.");
    };
  const frame: ProviderProductComponentPublicationEvaluator<"frame"> =
    async () => {
      throw new Error("Unexpected frame evaluation.");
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
  const flightController:
    ProviderProductComponentPublicationEvaluator<"flight-controller"> =
    async () => {
      throw new Error("Unexpected Flight Controller evaluation.");
    };
  const fpvCamera:
    ProviderProductComponentPublicationEvaluator<"fpv-camera"> =
    async () => {
      throw new Error("Unexpected FPV camera evaluation.");
    };
  const videoTransmitter:
    ProviderProductComponentPublicationEvaluator<"video-transmitter"> =
    async () => {
      throw new Error("Unexpected video transmitter evaluation.");
    };
  const videoAntenna:
    ProviderProductComponentPublicationEvaluator<"video-antenna"> =
    async () => {
      throw new Error("Unexpected video antenna evaluation.");
    };
  const digitalVtxSystem:
    ProviderProductComponentPublicationEvaluator<"digital-vtx-system"> =
    async () => {
      throw new Error("Unexpected digital vtx system evaluation.");
    };
  const radioReceiver:
    ProviderProductComponentPublicationEvaluator<"radio-receiver"> =
    async () => {
      throw new Error("Unexpected radio receiver evaluation.");
    };
  const gpsModule:
    ProviderProductComponentPublicationEvaluator<"gps-module"> =
    async () => {
      throw new Error("Unexpected GPS module evaluation.");
    };
  const buzzer: ProviderProductComponentPublicationEvaluator<"buzzer"> =
    async () => {
      throw new Error("Unexpected buzzer evaluation.");
    };

  return {
    evaluate: motor,
    service:
      createProviderProductComponentPublicationEvaluationService({
        evaluators: {
          battery,
          esc,
          "flight-controller": flightController,
          "fpv-camera": fpvCamera,
          "video-transmitter": videoTransmitter,
          "video-antenna": videoAntenna,
          "digital-vtx-system": digitalVtxSystem,
          "radio-receiver": radioReceiver,
          "gps-module": gpsModule,
          buzzer,
          frame,
          motor,
          propeller,
        },
      }),
  };
}

describe("provider product component publication page routing", () => {
  it.each([
    ["frame", "generic-frame"],
    ["propeller", "generic-propeller"],
    ["motor", "generic-motor"],
    ["battery", "generic-battery"],
    ["esc", "generic-esc"],
    ["flight-controller", "generic-flight-controller"],
    ["fc-esc-stack", "fc-esc-stack"],
  ] as const)("routes %s when its structured source matches", (category, route) => {
    expect(
      resolveProviderProductPublicationAvailability({
        reviewStatus: "approved",
        reviewedCategory: category,
        structuredSource: { category, revision: 1 },
      }),
    ).toEqual({ kind: "ready", route });
  });

  it("reports a reviewed/source mismatch instead of an unsupported workflow", () => {
    expect(
      resolveProviderProductPublicationAvailability({
        reviewStatus: "approved",
        reviewedCategory: "flight-controller",
        structuredSource: { category: "fc-esc-stack", revision: 1 },
      }),
    ).toEqual({
      kind: "category-mismatch",
      message:
        "La catégorie validée ne correspond pas à la source technique. Corrigez la catégorie dans la fiche Review.",
    });
  });

  it("reports a missing current structured source precisely", () => {
    expect(
      resolveProviderProductPublicationAvailability({
        reviewStatus: "approved",
        reviewedCategory: "esc",
        structuredSource: null,
      }),
    ).toMatchObject({ kind: "source-missing" });
  });
  it("keeps the existing publication link available to eligible frame reviews", () => {
    expect(reviewPageSource).toContain(
      "resolveProviderProductPublicationAvailability",
    );
    expect(reviewPageSource).toContain(
      "href={`/review/${providerProductId}/publication`}",
    );
  });

  it("routes frame through an explicit frame branch", () => {
    expect(resolveProviderProductPublicationPageCategory("frame")).toBe(
      "frame",
    );
    expect(pageSource).toContain('case "generic-frame":');
    expect(pageSource).toContain("ProviderProductFramePublicationForm");
  });

  it("routes motor through its explicit generic branch", () => {
    expect(resolveProviderProductPublicationPageCategory("motor")).toBe(
      "motor",
    );
    expect(pageSource).toContain('case "generic-motor":');
    expect(pageSource).toContain("ProviderProductMotorPublicationForm");
  });

  it("routes propeller explicitly without an implicit motor fallback", () => {
    expect(resolveProviderProductPublicationPageCategory("propeller")).toBe(
      "propeller",
    );
    expect(pageSource).toContain('case "generic-propeller":');
    expect(pageSource).toContain(
      "Cette catégorie ne dispose pas encore d'un parcours de publication.",
    );
  });

  it("routes battery through its explicit generic publication branch", () => {
    expect(resolveProviderProductPublicationPageCategory("battery")).toBe(
      "battery",
    );
    expect(resolveProviderProductPublicationPageRoute("battery")).toBe(
      "generic-battery",
    );
    expect(pageSource).toContain('case "generic-battery":');
    expect(pageSource).toContain("ProviderProductBatteryPublicationForm");
    expect(pageSource).toContain(
      "loadInitialBatteryPublicationEvaluation",
    );
  });

  it("routes esc through its explicit generic publication branch", () => {
    expect(resolveProviderProductPublicationPageCategory("esc")).toBe("esc");
    expect(resolveProviderProductPublicationPageRoute("esc")).toBe(
      "generic-esc",
    );
    expect(pageSource).toContain('case "generic-esc":');
    expect(pageSource).toContain("ProviderProductEscPublicationForm");
    expect(pageSource).toContain("loadInitialEscPublicationEvaluation");
    expect(pageSource).toMatch(
      /submitProviderProductComponentPublicationAction\.bind\(\s*null,\s*"esc",\s*providerProductId/,
    );
  });

  it("keeps the publication gate ahead of the esc form", () => {
    const branch = pageSource.slice(
      pageSource.indexOf('case "generic-esc":'),
      pageSource.indexOf('case "generic-frame":'),
    );
    expect(branch).toContain("if (!publicationEnabled)");
    expect(branch.indexOf("if (!publicationEnabled)")).toBeLessThan(
      branch.indexOf("<ProviderProductEscPublicationForm"),
    );
  });

  it("routes flight-controller through its explicit generic publication branch", () => {
    expect(
      resolveProviderProductPublicationPageCategory("flight-controller"),
    ).toBe("flight-controller");
    expect(
      resolveProviderProductPublicationPageRoute("flight-controller"),
    ).toBe("generic-flight-controller");
    expect(pageSource).toContain('case "generic-flight-controller":');
    expect(pageSource).toContain(
      "ProviderProductFlightControllerPublicationForm",
    );
    expect(pageSource).toContain(
      "loadInitialFlightControllerPublicationEvaluation",
    );
    expect(pageSource).toMatch(
      /submitProviderProductComponentPublicationAction\.bind\(\s*null,\s*"flight-controller",\s*providerProductId/,
    );
  });

  it("keeps the publication gate ahead of flight-controller evaluation and rendering", () => {
    const branch = pageSource.slice(
      pageSource.indexOf('case "generic-flight-controller":'),
      pageSource.indexOf('case "generic-frame":'),
    );
    expect(branch).toContain("if (!publicationEnabled)");
    expect(branch.indexOf("if (!publicationEnabled)")).toBeLessThan(
      branch.indexOf("loadInitialFlightControllerPublicationEvaluation"),
    );
    expect(branch.indexOf("if (!publicationEnabled)")).toBeLessThan(
      branch.indexOf("<ProviderProductFlightControllerPublicationForm"),
    );
  });

  it("does not route another category to the flight-controller form", () => {
    expect(resolveProviderProductPublicationPageRoute("battery")).not.toBe(
      "generic-flight-controller",
    );
    expect(resolveProviderProductPublicationPageCategory("fc-esc-stack")).toBeNull();
  });

  it("keeps the creation form hidden for an active linked publication", () => {
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "published",
        publicComponentId: "component-flight-controller",
      }),
    ).toBe("published");
    expect(pageSource.indexOf("<ExistingPublicationState")).toBeLessThan(
      pageSource.indexOf("const publicationAvailability ="),
    );
  });

  it("renders flight-controller withdrawal for an active linked publication", () => {
    expect(
      canRenderGenericPublicationWithdrawal({
        category: "flight-controller",
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-flight-controller",
        publicComponentCategory: "flight-controller",
      }),
    ).toBe(true);
    expect(pageSource).toContain("flightControllerWithdrawalVisible");
    expect(pageSource).toMatch(
      /flightControllerWithdrawalVisible\s*\?\s*"flight-controller"/,
    );
  });

  it("hides flight-controller withdrawal when a gate or publication invariant fails", () => {
    for (const input of [
      {
        publicationEnabled: false,
        withdrawalEnabled: true,
        publicationStatus: "published" as const,
        publicComponentId: "component-flight-controller",
        publicComponentCategory: "flight-controller",
      },
      {
        publicationEnabled: true,
        withdrawalEnabled: false,
        publicationStatus: "published" as const,
        publicComponentId: "component-flight-controller",
        publicComponentCategory: "flight-controller",
      },
      {
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "unpublished" as const,
        publicComponentId: "component-flight-controller",
        publicComponentCategory: "flight-controller",
      },
      {
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "withdrawn" as const,
        publicComponentId: "component-flight-controller",
        publicComponentCategory: "flight-controller",
      },
      {
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published" as const,
        publicComponentId: null,
        publicComponentCategory: "flight-controller",
      },
      {
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published" as const,
        publicComponentId: "component-flight-controller",
        publicComponentCategory: "esc",
      },
    ]) {
      expect(
        canRenderGenericPublicationWithdrawal({
          category: "flight-controller",
          ...input,
        }),
      ).toBe(false);
    }
  });

  it("binds flight-controller to the generic withdrawal action with server data", () => {
    expect(pageSource).toMatch(
      /submitProviderProductComponentPublicationWithdrawalAction\.bind\(\s*null,\s*genericWithdrawalCategory,\s*providerProductId,\s*href/,
    );
    expect(pageSource).toContain(
      "<ProviderProductComponentPublicationWithdrawalForm",
    );
    expect(genericWithdrawalFormSource).not.toMatch(
      /name="(?:category|providerProductId|publicComponentHref)"/,
    );
  });

  it("keeps a withdrawn flight-controller publication out of creation and withdrawal forms", () => {
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "withdrawn",
        publicComponentId: "component-flight-controller",
      }),
    ).toBe("withdrawn");
    expect(
      canRenderGenericPublicationWithdrawal({
        category: "flight-controller",
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "withdrawn",
        publicComponentId: "component-flight-controller",
        publicComponentCategory: "flight-controller",
      }),
    ).toBe(false);
    expect(pageSource.indexOf("<ExistingPublicationState")).toBeLessThan(
      pageSource.indexOf("const publicationAvailability ="),
    );
  });

  it("renders esc withdrawal only for an active linked esc publication", () => {
    expect(
      canRenderGenericPublicationWithdrawal({
        category: "esc",
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-esc",
        publicComponentCategory: "esc",
      }),
    ).toBe(true);
    expect(pageSource).toContain("escWithdrawalVisible");
    expect(pageSource).toMatch(/escWithdrawalVisible\s*\?\s*"esc"/);
  });

  it("hides esc withdrawal when a gate or publication invariant fails", () => {
    for (const input of [
      { publicationEnabled: false, withdrawalEnabled: true, publicationStatus: "published" as const, publicComponentId: "component-esc", publicComponentCategory: "esc" },
      { publicationEnabled: true, withdrawalEnabled: false, publicationStatus: "published" as const, publicComponentId: "component-esc", publicComponentCategory: "esc" },
      { publicationEnabled: true, withdrawalEnabled: true, publicationStatus: "unpublished" as const, publicComponentId: "component-esc", publicComponentCategory: "esc" },
      { publicationEnabled: true, withdrawalEnabled: true, publicationStatus: "withdrawn" as const, publicComponentId: "component-esc", publicComponentCategory: "esc" },
      { publicationEnabled: true, withdrawalEnabled: true, publicationStatus: "published" as const, publicComponentId: null, publicComponentCategory: "esc" },
      { publicationEnabled: true, withdrawalEnabled: true, publicationStatus: "published" as const, publicComponentId: "component-esc", publicComponentCategory: "battery" },
    ]) {
      expect(
        canRenderGenericPublicationWithdrawal({ category: "esc", ...input }),
      ).toBe(false);
    }
  });

  it("binds esc to the existing generic withdrawal action", () => {
    expect(pageSource).toMatch(
      /submitProviderProductComponentPublicationWithdrawalAction\.bind\(\s*null,\s*genericWithdrawalCategory,\s*providerProductId,\s*href/,
    );
    expect(pageSource).toContain(
      "<ProviderProductComponentPublicationWithdrawalForm",
    );
  });

  it("renders battery withdrawal only for an active linked publication", () => {
    expect(
      canRenderGenericPublicationWithdrawal({
        category: "battery",
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-battery",
        publicComponentCategory: "battery",
      }),
    ).toBe(true);
    expect(pageSource).toContain("batteryWithdrawalVisible");
    expect(pageSource).toMatch(/batteryWithdrawalVisible\s*\?\s*"battery"/);
  });

  it("keeps battery withdrawal behind publication and withdrawal gates", () => {
    for (const gates of [
      { publicationEnabled: false, withdrawalEnabled: true },
      { publicationEnabled: true, withdrawalEnabled: false },
    ]) {
      expect(
        canRenderGenericPublicationWithdrawal({
          category: "battery",
          ...gates,
          publicationStatus: "published",
          publicComponentId: "component-battery",
          publicComponentCategory: "battery",
        }),
      ).toBe(false);
    }
  });

  it("does not render battery withdrawal for inactive or absent publication data", () => {
    for (const state of [
      { publicationStatus: "withdrawn" as const, publicComponentId: "component-battery" },
      { publicationStatus: "unpublished" as const, publicComponentId: "component-battery" },
      { publicationStatus: "published" as const, publicComponentId: null },
    ]) {
      expect(
        canRenderGenericPublicationWithdrawal({
          category: "battery",
          publicationEnabled: true,
          withdrawalEnabled: true,
          ...state,
          publicComponentCategory: "battery",
        }),
      ).toBe(false);
    }
  });

  it("binds battery to the existing generic withdrawal action", () => {
    expect(pageSource).toMatch(
      /submitProviderProductComponentPublicationWithdrawalAction\.bind\(\s*null,\s*genericWithdrawalCategory,/,
    );
    expect(pageSource).toContain(
      "<ProviderProductComponentPublicationWithdrawalForm",
    );
  });

  it("keeps the publication feature gate ahead of the battery form", () => {
    const batteryBranch = pageSource.slice(
      pageSource.indexOf('case "generic-battery":'),
      pageSource.indexOf('case "generic-frame":'),
    );

    expect(batteryBranch).toContain("if (!publicationEnabled)");
    expect(batteryBranch.indexOf("if (!publicationEnabled)")).toBeLessThan(
      batteryBranch.indexOf("loadInitialBatteryPublicationEvaluation"),
    );
  });

  it("renders generic withdrawal only for an active frame publication", () => {
    expect(
      canRenderFramePublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-frame",
        publicComponentCategory: "frame",
      }),
    ).toBe(true);
    expect(pageSource).toContain(
      "ProviderProductComponentPublicationWithdrawalForm",
    );
  });

  it("keeps the historical withdrawn frame screen without a withdrawal form", () => {
    expect(
      canRenderFramePublicationWithdrawal({
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "withdrawn",
        publicComponentId: "component-frame",
        publicComponentCategory: "frame",
      }),
    ).toBe(false);
    expect(pageSource).toContain("Publication retirée");
  });

  it("routes motor withdrawal through the generic form", () => {
    expect(pageSource).toContain(
      "ProviderProductComponentPublicationWithdrawalForm",
    );
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
  });

  it("routes propeller withdrawal through the generic form", () => {
    expect(pageSource).toContain(
      "ProviderProductComponentPublicationWithdrawalForm",
    );
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
  });

  it("routes propeller to the generic publication form", () => {
    expect(resolveProviderProductPublicationPageRoute("propeller")).toBe(
      "generic-propeller",
    );
    expect(pageSource).toContain(
      "ProviderProductPropellerPublicationForm",
    );
  });

  it("loads propeller through the generic initial evaluation", () => {
    expect(pageSource).toContain(
      "loadInitialPropellerPublicationEvaluation",
    );
    expect(pageSource).toContain(
      "createPostgresProviderProductComponentPublicationEvaluationService",
    );
  });

  it("does not use the historical propeller publication action anymore", () => {
    expect(pageSource).not.toContain(
      "previewPropellerPublicationDraftAction",
    );
    expect(pageSource).not.toContain("<PublicationDraftForm");
  });

  it("keeps frame on its validated generic route", () => {
    expect(resolveProviderProductPublicationPageRoute("frame")).toBe(
      "generic-frame",
    );
    expect(pageSource).toContain("loadInitialFramePublicationEvaluation");
    expect(pageSource).toContain("ProviderProductFramePublicationForm");
  });

  it("routes motor through its validated generic publication route", () => {
    expect(resolveProviderProductPublicationPageRoute("motor")).toBe(
      "generic-motor",
    );
    expect(pageSource).toContain(
      "loadInitialMotorPublicationEvaluation",
    );
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationAction.bind",
    );
  });

  it("presents a successful generic propeller publication", () => {
    const result = {
      providerProductId: "provider-product-propeller",
      publicComponentId: "public-component-propeller",
      publicComponentSlug: "propeller-slug",
      publicationId: "publication-propeller",
      publicationStatus: "published",
    } as const;
    const presentation =
      presentProviderProductComponentPublicationActionState({
        kind: "published",
        category: "propeller",
        result,
      });

    expect(presentation).toMatchObject({
      kind: "published",
      category: "propeller",
      title: "Publication enregistrée",
      result,
    });
  });

  it("keeps the exact public propeller link after publication", () => {
    const presentation =
      presentProviderProductComponentPublicationActionState({
        kind: "published",
        category: "propeller",
        result: {
          providerProductId: "provider-product-propeller",
          publicComponentId: "public-component-propeller",
          publicComponentSlug: "propeller-slug",
          publicationId: "publication-propeller",
          publicationStatus: "published",
        },
      });

    expect(
      presentation.kind === "published"
        ? presentation.publicHref
        : null,
    ).toBe("/builder/components/propeller/propeller-slug");
  });

  it("keeps the generic propeller withdrawal integration", () => {
    expect(pageSource).toContain(
      "canRenderPropellerPublicationWithdrawal",
    );
    expect(pageSource).toContain(
      "<ProviderProductComponentPublicationWithdrawalForm",
    );
  });

  it("keeps the historical propeller withdrawn screen", () => {
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "withdrawn",
        publicComponentId: "public-component-propeller",
      }),
    ).toBe("withdrawn");
    expect(pageSource).toContain("Publication retirée");
  });

  it("hides the propeller creation form after generic publication", () => {
    expect(propellerFormSource).toContain(
      'if (state.kind === "published")',
    );
    expect(propellerFormSource).toContain(
      "ProviderProductComponentPublicationFeedback state={state}",
    );
  });

  it("keeps generic motor publication and withdrawal connected", () => {
    expect(pageSource).toContain(
      "ProviderProductMotorPublicationForm",
    );
    expect(pageSource).toContain(
      "canRenderGenericPublicationWithdrawal",
    );
  });

  it("keeps the generic propeller withdrawal action connected", () => {
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
    expect(pageSource).not.toContain(
      "withdrawPropellerPublicationAction.bind",
    );
  });
});

describe("generic motor publication page migration", () => {
  it("loads motor through the generic initial evaluation", () => {
    expect(pageSource).toContain(
      "loadInitialMotorPublicationEvaluation",
    );
    expect(pageSource).toContain(
      "createPostgresProviderProductComponentPublicationEvaluationService",
    );
  });

  it("renders the dedicated generic motor form", () => {
    expect(pageSource).toContain("ProviderProductMotorPublicationForm");
    expect(pageSource).toContain('case "generic-motor":');
  });

  it("does not use the historical motor preview action", () => {
    expect(pageSource).not.toContain(
      "previewMotorPublicationDraftAction",
    );
    expect(pageSource).not.toContain("<MotorPublicationDraftForm");
  });

  it("does not use the historical motor publication action", () => {
    expect(pageSource).not.toContain("submitMotorPublicationDraft");
    expect(pageSource).not.toContain(
      "createPostgresMotorPublicationRepository",
    );
  });

  it("presents a successful generic motor publication", () => {
    const result = {
      providerProductId: "provider-product-motor",
      publicComponentId: "public-component-motor",
      publicationId: "publication-motor",
      category: "motor",
      slug: "motor-slug",
      publicationStatus: "published",
      componentCatalogStatus: "active",
      acknowledgedWarningCodes: [],
      changed: true,
    } as const;
    const presentation =
      presentProviderProductComponentPublicationActionState({
        kind: "published",
        category: "motor",
        result,
      });

    expect(presentation).toMatchObject({
      kind: "published",
      category: "motor",
      title: "Publication enregistrée",
      publicHref: "/builder/components/motor/motor-slug",
      result,
    });
  });

  it("keeps the generic motor withdrawal integration", () => {
    expect(pageSource).toContain(
      "ProviderProductComponentPublicationWithdrawalForm",
    );
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
    expect(pageSource).toContain(
      'category: "motor"',
    );
  });

  it("keeps the frame generic route unchanged", () => {
    expect(resolveProviderProductPublicationPageRoute("frame")).toBe(
      "generic-frame",
    );
    expect(pageSource).toContain("ProviderProductFramePublicationForm");
    expect(pageSource).toContain("loadInitialFramePublicationEvaluation");
  });

  it("keeps the propeller generic route unchanged", () => {
    expect(resolveProviderProductPublicationPageRoute("propeller")).toBe(
      "generic-propeller",
    );
    expect(pageSource).toContain(
      "ProviderProductPropellerPublicationForm",
    );
    expect(pageSource).toContain(
      "loadInitialPropellerPublicationEvaluation",
    );
  });
});

describe("initial motor publication evaluation", () => {
  it("creates the exact initial motor parsed form", () => {
    expect(
      createInitialMotorPublicationParsedForm("provider-motor"),
    ).toEqual({
      category: "motor",
      intent: "preview",
      confirmed: false,
      executionArguments: {
        input: {
          providerProductId: "provider-motor",
          overrides: {},
          acknowledgedQualityWarnings: [],
        },
      },
    });
  });

  it("keeps the motor category server-controlled", () => {
    expect(
      createInitialMotorPublicationParsedForm("provider-motor").category,
    ).toBe("motor");
  });

  it("uses the preview intent", () => {
    expect(
      createInitialMotorPublicationParsedForm("provider-motor").intent,
    ).toBe("preview");
  });

  it("does not confirm initial publication", () => {
    expect(
      createInitialMotorPublicationParsedForm("provider-motor").confirmed,
    ).toBe(false);
  });

  it("starts with empty overrides and acknowledgements", () => {
    const input =
      createInitialMotorPublicationParsedForm("provider-motor")
        .executionArguments.input;

    expect(input.overrides).toEqual({});
    expect(input.acknowledgedQualityWarnings).toEqual([]);
    expect(input.note).toBeUndefined();
  });

  it("calls the generic evaluation service once with the exact request", async () => {
    const fake = createInitialMotorEvaluationService();
    const result = await loadInitialMotorPublicationEvaluation({
      providerProductId: "provider-motor",
      evaluationService: fake.service,
    });

    expect(fake.evaluate).toHaveBeenCalledTimes(1);
    expect(fake.evaluate).toHaveBeenCalledWith({
      category: "motor",
      parsedForm: result.parsedForm,
    });
    expect(result.evaluation).toBe(initialMotorEvaluation);
  });
});

describe("generic motor withdrawal page migration", () => {
  it("renders generic withdrawal for an active motor publication", () => {
    expect(
      canRenderGenericPublicationWithdrawal({
        category: "motor",
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-motor",
        publicComponentCategory: "motor",
      }),
    ).toBe(true);
    expect(pageSource).toContain(
      "<ProviderProductComponentPublicationWithdrawalForm",
    );
  });

  it("keeps the motor category bound on the server", () => {
    expect(pageSource).toContain('category: "motor"');
    expect(pageSource).toMatch(
      /submitProviderProductComponentPublicationWithdrawalAction\.bind\(\s*null,\s*genericWithdrawalCategory,/,
    );
  });

  it("uses the generic withdrawal Server Action", () => {
    expect(pageSource).toContain(
      'from "./provider-product-component-publication-withdrawal-action"',
    );
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
  });

  it("does not render the historical motor withdrawal form from the page", () => {
    expect(pageSource).not.toContain("MotorPublicationWithdrawalForm");
    expect(pageSource).not.toContain(
      'from "./motor-publication-withdrawal-form"',
    );
  });

  it("does not call the historical motor withdrawal action from the page", () => {
    expect(pageSource).not.toContain("withdrawMotorPublicationAction");
    expect(pageSource).not.toContain(
      'from "./motor-publication-withdrawal-action"',
    );
  });

  it("keeps the withdrawn screen prioritary", () => {
    expect(
      getPropellerPublicationPageMode({
        kind: "publication",
        publicationStatus: "withdrawn",
        publicComponentId: "component-motor",
      }),
    ).toBe("withdrawn");
    expect(
      canRenderGenericPublicationWithdrawal({
        category: "motor",
        publicationEnabled: true,
        withdrawalEnabled: true,
        publicationStatus: "withdrawn",
        publicComponentId: "component-motor",
        publicComponentCategory: "motor",
      }),
    ).toBe(false);
  });

  it("keeps propeller on the generic withdrawal form", () => {
    expect(pageSource).toContain(
      "<ProviderProductComponentPublicationWithdrawalForm",
    );
    expect(pageSource).not.toContain(
      'from "./publication-withdrawal-form"',
    );
  });

  it("keeps propeller on the generic withdrawal action", () => {
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
    expect(pageSource).not.toContain("withdrawPropellerPublicationAction");
  });

  it("keeps motor withdrawal on the generic server-bound path", () => {
    expect(pageSource).toContain(
      "<ProviderProductComponentPublicationWithdrawalForm",
    );
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
    expect(pageSource).toMatch(/motorWithdrawalVisible\s*\?\s*"motor"/);
    expect(pageSource).not.toContain("MotorPublicationWithdrawalForm");
    expect(pageSource).not.toContain("withdrawMotorPublicationAction");
  });

  it("keeps lifecycle and repository orchestration outside the client form", () => {
    expect(genericWithdrawalFormSource).not.toMatch(
      /\b(executeWithdrawal|createPostgres|repository|dispatcher)\b/,
    );
    expect(genericWithdrawalFormSource).not.toContain("src/server");
  });
});

describe("generic propeller withdrawal page migration", () => {
  it("renders generic withdrawal for an active propeller publication", () => {
    expect(
      canRenderGenericPublicationWithdrawal({
        category: "propeller",
        publicationEnabled: false,
        withdrawalEnabled: true,
        publicationStatus: "published",
        publicComponentId: "component-propeller",
        publicComponentCategory: "propeller",
      }),
    ).toBe(true);
    expect(pageSource).toContain(
      "<ProviderProductComponentPublicationWithdrawalForm",
    );
  });

  it("keeps the propeller category bound on the server", () => {
    expect(pageSource).toContain('? "propeller"');
    expect(pageSource).toMatch(
      /submitProviderProductComponentPublicationWithdrawalAction\.bind\(\s*null,\s*genericWithdrawalCategory,/,
    );
  });

  it("uses the generic withdrawal Server Action for propeller", () => {
    expect(pageSource).toContain(
      'from "./provider-product-component-publication-withdrawal-action"',
    );
    expect(pageSource).toContain(
      "submitProviderProductComponentPublicationWithdrawalAction.bind",
    );
  });

  it("does not render the historical propeller form from the page", () => {
    expect(pageSource).not.toContain("<PublicationWithdrawalForm");
    expect(pageSource).not.toContain(
      'from "./publication-withdrawal-form"',
    );
  });

  it("does not call the historical propeller action from the page", () => {
    expect(pageSource).not.toContain("withdrawPropellerPublicationAction");
    expect(pageSource).not.toContain('from "./actions"');
  });

  it("keeps the published card and public link in the generic form", () => {
    expect(genericWithdrawalFormSource).toContain("Composant publié");
    expect(genericWithdrawalFormSource).toContain(
      "Voir le composant public",
    );
    expect(pageSource).toContain(
      "publicComponentSlug={publicationState.publicComponentSlug}",
    );
  });

  it("leaves historical propeller modules available but disconnected", () => {
    expect(historicalPropellerWithdrawalFormSource).toContain(
      "export function PublicationWithdrawalForm",
    );
    expect(historicalPropellerActionsSource).toContain(
      "export async function withdrawPropellerPublicationAction",
    );
    expect(pageSource).not.toContain(
      'from "./publication-withdrawal-form"',
    );
  });

  it("keeps backend orchestration outside the generic client form", () => {
    expect(genericWithdrawalFormSource).not.toMatch(
      /\b(executeWithdrawal|createPostgres|repository|dispatcher)\b/,
    );
    expect(genericWithdrawalFormSource).not.toContain("src/server");
  });
});
