import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import { ComponentPublicationRegistryError } from "../component-publication-registry";
import { FramePublicationError } from "../frame-publication";
import { MotorPublicationError } from "../motor-publication";
import {
  ProviderProductComponentPublicationFormError,
} from "../provider-product-component-publication-form";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../provider-product-component-publication-form";
import type {
  ProviderProductComponentLifecycleService,
  ProviderProductComponentPublicationResultFor,
  ProviderProductComponentPublicationRequestFor,
} from "../provider-product-component-lifecycle";
import { PropellerPublicationError } from "../propeller-publication";
import type {
  submitProviderProductComponentPublicationAction,
} from "../../app/review/[providerProductId]/publication/provider-product-component-publication-action";
import {
  executeProviderProductComponentPublicationAction,
  PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE,
} from "./provider-product-component-publication-action";
import {
  createProviderProductComponentPublicationRevalidationPaths,
} from "./provider-product-component-publication-action-support";
import type {
  ProviderProductComponentPublicationActionParsedForm,
  ProviderProductComponentPublicationActionState,
  ProviderProductComponentPublicationPreviewActionState,
  ProviderProductComponentPublishedActionState,
} from "./provider-product-component-publication-action-types";

const parserMocks = vi.hoisted(() => ({
  parse: vi.fn(),
}));

vi.mock(
  "../provider-product-component-publication-form",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../provider-product-component-publication-form")
    >()),
    parseProviderProductComponentPublicationForm: parserMocks.parse,
  }),
);

const frameParsed = {
  category: "frame",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-frame",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"frame">;

const motorAcknowledgements = Object.freeze([
  {
    code: "missing-motor-title-signal" as const,
    fingerprint: `motor-quality-v1:${"a".repeat(64)}`,
  },
]);

const motorParsed = {
  category: "motor",
  intent: "publish",
  confirmed: true,
  executionArguments: {
    input: {
      providerProductId: "provider-product-motor",
      overrides: {},
      acknowledgedQualityWarnings: motorAcknowledgements,
      note: "validated note",
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"motor">;

const propellerParsed = {
  category: "propeller",
  intent: "publish",
  confirmed: true,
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
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"frame">
>;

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
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"motor">
>;

const propellerResult = {
  providerProductId: "provider-product-propeller",
  publicComponentId: "component-propeller",
  publicComponentSlug: "propeller-slug",
  publicationId: "publication-propeller",
  publicationStatus: "published",
} satisfies ProviderProductComponentPublicationResultFor<
  ProviderProductComponentPublicationRequestFor<"propeller">
>;

function createLifecycleService() {
  return {
    executePublication: vi.fn(),
    executeWithdrawal: vi.fn(),
  } as unknown as ProviderProductComponentLifecycleService;
}

function formData() {
  return new FormData();
}

async function execute(
  parsed: ProviderProductComponentPublicationActionParsedForm,
  result: typeof frameResult | typeof motorResult | typeof propellerResult,
) {
  const lifecycleService = createLifecycleService();
  parserMocks.parse.mockReturnValue(parsed);
  vi.mocked(lifecycleService.executePublication).mockResolvedValue(result);

  const actionResult =
    await executeProviderProductComponentPublicationAction({
      category: parsed.category,
      providerProductId: parsed.executionArguments.input.providerProductId,
      formData: formData(),
      lifecycleService,
    });

  return { actionResult, lifecycleService };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("types and states", () => {
  it("keeps the exact available category union", () => {
    expectTypeOf<AvailableComponentPublicationCategory>().toEqualTypeOf<
      "frame" | "motor" | "propeller"
    >();
  });

  it("exposes a frozen idle initial state", () => {
    expect(PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE).toEqual({
      kind: "idle",
    });
    expect(Object.isFrozen(PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE))
      .toBe(true);
  });

  it("keeps preview states discriminated by category", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublicationPreviewActionState,
        { category: "frame" }
      >["parsedForm"]
    >().toEqualTypeOf<
      ParsedProviderProductComponentPublicationFormFor<"frame">
    >();
  });

  it("keeps the exact frame publication result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "frame" }
      >["result"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"frame">
      >
    >();
  });

  it("keeps the exact motor publication result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "motor" }
      >["result"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"motor">
      >
    >();
  });

  it("keeps the exact propeller publication result", () => {
    expectTypeOf<
      Extract<
        ProviderProductComponentPublishedActionState,
        { category: "propeller" }
      >["result"]
    >().toEqualTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"propeller">
      >
    >();
  });

  it("does not expose repository or clock in parsed forms", () => {
    type FrameArguments = Extract<
      ProviderProductComponentPublicationActionParsedForm,
      { category: "frame" }
    >["executionArguments"];
    expectTypeOf<"repository" extends keyof FrameArguments ? true : false>()
      .toEqualTypeOf<false>();
    expectTypeOf<"clock" extends keyof FrameArguments ? true : false>()
      .toEqualTypeOf<false>();
  });

  it("keeps the bound action compatible with useActionState", () => {
    type ActionParameters =
      Parameters<typeof submitProviderProductComponentPublicationAction>;
    type BoundParameters = ActionParameters extends [
      unknown,
      unknown,
      ...infer TParameters,
    ]
      ? TParameters
      : never;
    type BoundAction = (
      ...parameters: BoundParameters
    ) => ReturnType<typeof submitProviderProductComponentPublicationAction>;

    expectTypeOf<BoundAction>().toMatchTypeOf<
      (
        previousState: ProviderProductComponentPublicationActionState,
        formData: FormData,
      ) => Promise<ProviderProductComponentPublicationActionState>
    >();
  });
});

describe("preview", () => {
  it("returns a frame preview", async () => {
    const parsed = { ...frameParsed, intent: "preview" as const, confirmed: false };
    const { actionResult } = await execute(parsed, frameResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "frame",
    });
  });

  it("returns a motor preview", async () => {
    const parsed = { ...motorParsed, intent: "preview" as const, confirmed: false };
    const { actionResult } = await execute(parsed, motorResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "motor",
    });
  });

  it("returns a propeller preview", async () => {
    const parsed = {
      ...propellerParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult } = await execute(parsed, propellerResult);

    expect(actionResult.state).toMatchObject({
      kind: "validated-preview",
      category: "propeller",
    });
  });

  it("preserves the parsed form by identity", async () => {
    const parsed = { ...frameParsed, intent: "preview" as const, confirmed: false };
    const { actionResult } = await execute(parsed, frameResult);

    expect(
      actionResult.state.kind === "validated-preview"
        ? actionResult.state.parsedForm
        : null,
    ).toBe(parsed);
  });

  it("does not call the lifecycle for previews", async () => {
    const parsed = { ...motorParsed, intent: "preview" as const, confirmed: false };
    const { lifecycleService } = await execute(parsed, motorResult);

    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("does not produce preview revalidation paths", async () => {
    const parsed = {
      ...propellerParsed,
      intent: "preview" as const,
      confirmed: false,
    };
    const { actionResult } = await execute(parsed, propellerResult);

    expect(actionResult.revalidationPaths).toEqual([]);
  });
});

describe("publication", () => {
  it("publishes frame through the lifecycle", async () => {
    const { lifecycleService } = await execute(frameParsed, frameResult);

    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "frame",
      executionArguments: frameParsed.executionArguments,
    });
  });

  it("publishes motor through the lifecycle", async () => {
    const { lifecycleService } = await execute(motorParsed, motorResult);

    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "motor",
      executionArguments: motorParsed.executionArguments,
    });
  });

  it("publishes propeller through the lifecycle", async () => {
    const { lifecycleService } = await execute(propellerParsed, propellerResult);

    expect(lifecycleService.executePublication).toHaveBeenCalledWith({
      category: "propeller",
      executionArguments: propellerParsed.executionArguments,
    });
  });

  it("preserves the historical input by identity", async () => {
    const { lifecycleService } = await execute(frameParsed, frameResult);
    const request = vi.mocked(lifecycleService.executePublication).mock.calls[0]?.[0];

    expect(request?.executionArguments.input).toBe(
      frameParsed.executionArguments.input,
    );
  });

  it("preserves acknowledgement objects by identity", async () => {
    const { lifecycleService } = await execute(motorParsed, motorResult);
    const request = vi.mocked(lifecycleService.executePublication).mock.calls[0]?.[0];

    expect(
      request?.category === "motor"
        ? request.executionArguments.input.acknowledgedQualityWarnings
        : null,
    ).toBe(motorAcknowledgements);
  });

  it("preserves the publication result by identity", async () => {
    const { actionResult } = await execute(propellerParsed, propellerResult);

    expect(
      actionResult.state.kind === "published"
        ? actionResult.state.result
        : null,
    ).toBe(propellerResult);
  });

  it("calls only executePublication", async () => {
    const { lifecycleService } = await execute(motorParsed, motorResult);

    expect(lifecycleService.executePublication).toHaveBeenCalledTimes(1);
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("requires explicit confirmation before publication", async () => {
    const parsed = { ...frameParsed, confirmed: false };
    const { actionResult, lifecycleService } = await execute(parsed, frameResult);

    expect(actionResult.state).toEqual({
      kind: "error",
      category: "frame",
      code: "confirmation-required",
      message: "Confirmez explicitement la publication.",
      issues: [
        {
          field: "confirmPublication",
          code: "confirmation-required",
          message: "Confirmation de publication requise.",
        },
      ],
    });
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
    expect(actionResult.revalidationPaths).toEqual([]);
  });
});

describe("errors", () => {
  it("serializes form errors with their safe issues", async () => {
    parserMocks.parse.mockImplementation(() => {
      throw new ProviderProductComponentPublicationFormError(
        "invalid-form-data",
        "Formulaire invalide.",
        [{ field: "slug", code: "invalid-value", message: "Valeur invalide." }],
      );
    });

    const result = await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService: createLifecycleService(),
    });

    expect(result.state).toEqual({
      kind: "error",
      category: undefined,
      code: "invalid-form-data",
      message: "Formulaire invalide.",
      issues: [
        { field: "slug", code: "invalid-value", message: "Valeur invalide." },
      ],
    });
  });

  it("serializes invalid registry categories", async () => {
    parserMocks.parse.mockImplementation(() => {
      throw new ComponentPublicationRegistryError(
        "invalid-category",
        "Categorie de publication invalide.",
      );
    });

    const result = await executeProviderProductComponentPublicationAction({
      category: "secret-category",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService: createLifecycleService(),
    });

    expect(result.state).toMatchObject({
      kind: "error",
      code: "invalid-category",
      message: "Categorie de publication invalide.",
    });
  });

  it("serializes unavailable registry categories", async () => {
    parserMocks.parse.mockImplementation(() => {
      throw new ComponentPublicationRegistryError(
        "publication-unavailable",
        "Publication indisponible pour cette categorie.",
      );
    });

    const result = await executeProviderProductComponentPublicationAction({
      category: "battery",
      providerProductId: "provider-product-battery",
      formData: formData(),
      lifecycleService: createLifecycleService(),
    });

    expect(result.state).toMatchObject({
      kind: "error",
      code: "publication-unavailable",
    });
  });

  it("serializes frame publication errors", async () => {
    const error = new FramePublicationError("quality-blocked", "Frame bloquee.");
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(frameParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      category: "frame",
      code: "quality-blocked",
      message: "Frame bloquee.",
    });
  });

  it("serializes motor publication errors", async () => {
    const error = new MotorPublicationError("slug-conflict", "Slug indisponible.");
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(motorParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "motor",
      providerProductId: "provider-product-motor",
      formData: formData(),
      lifecycleService,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      category: "motor",
      code: "slug-conflict",
    });
  });

  it("serializes propeller publication errors", async () => {
    const error = new PropellerPublicationError(
      "publication-not-ready",
      "Publication incomplete.",
    );
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(propellerParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "propeller",
      providerProductId: "provider-product-propeller",
      formData: formData(),
      lifecycleService,
    });

    expect(result.state).toMatchObject({
      kind: "error",
      category: "propeller",
      code: "publication-not-ready",
    });
  });

  it("returns plain serializable registry error state", async () => {
    const error = new ComponentPublicationRegistryError(
      "publication-unavailable",
      "Publication indisponible pour cette categorie.",
    );
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(frameParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(error);

    const result = await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService,
    });

    expect(result.state).not.toBeInstanceOf(Error);
    expect(result.state).not.toHaveProperty("stack");
    expect(result.state).not.toHaveProperty("cause");
    expect(result.state).toMatchObject({
      kind: "error",
      code: "publication-unavailable",
    });
  });

  it("sanitizes unknown errors without exposing their message", async () => {
    const lifecycleService = createLifecycleService();
    parserMocks.parse.mockReturnValue(frameParsed);
    vi.mocked(lifecycleService.executePublication).mockRejectedValue(
      new Error("postgres://user:secret@remote.example/db SELECT private"),
    );

    const result = await executeProviderProductComponentPublicationAction({
      category: "frame",
      providerProductId: "provider-product-frame",
      formData: formData(),
      lifecycleService,
    });
    const serialized = JSON.stringify(result.state);

    expect(result.state).toMatchObject({
      kind: "error",
      code: "publication-failed",
      message: "Publication du composant impossible pour le moment.",
    });
    expect(serialized).not.toContain("postgres://");
    expect(serialized).not.toContain("SELECT");
  });
});

describe("revalidation", () => {
  it("includes the common historical paths", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "frame",
      providerProductId: "provider-product-frame",
      result: frameResult,
    });

    expect(paths).toEqual(expect.arrayContaining(["/components", "/builder/catalog"]));
  });

  it("includes the builder category selection path", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "motor",
      providerProductId: "provider-product-motor",
      result: motorResult,
    });

    expect(paths).toContain("/builder/select/motor");
  });

  it("includes the provider product review path", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "propeller",
      providerProductId: "provider-product-propeller",
      result: propellerResult,
    });

    expect(paths).toContain("/review/provider-product-propeller");
  });

  it("includes the provider product publication path", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "frame",
      providerProductId: "provider-product-frame",
      result: frameResult,
    });

    expect(paths).toContain(
      "/review/provider-product-frame/publication",
    );
  });

  it("uses frame and motor slug for public detail paths", () => {
    const framePaths =
      createProviderProductComponentPublicationRevalidationPaths({
        category: "frame",
        providerProductId: "provider-product-frame",
        result: frameResult,
      });
    const motorPaths =
      createProviderProductComponentPublicationRevalidationPaths({
        category: "motor",
        providerProductId: "provider-product-motor",
        result: motorResult,
      });

    expect(framePaths).toContain("/builder/components/frame/frame-slug");
    expect(motorPaths).toContain("/builder/components/motor/motor-slug");
  });

  it("uses propeller publicComponentSlug and deduplicates paths", () => {
    const paths = createProviderProductComponentPublicationRevalidationPaths({
      category: "propeller",
      providerProductId: "provider-product-propeller",
      result: propellerResult,
    });

    expect(paths).toContain(
      "/builder/components/propeller/propeller-slug",
    );
    expect(new Set(paths).size).toBe(paths.length);
  });
});
