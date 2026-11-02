import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { BatteryPublicationWithdrawalError } from "../battery-publication-withdrawal/battery-publication-withdrawal-errors";
import type { WithdrawPublishedBatteryResult } from "../battery-publication-withdrawal/battery-publication-withdrawal-types";
import { EscPublicationWithdrawalError } from "../esc-publication-withdrawal/esc-publication-withdrawal-errors";
import type { WithdrawPublishedEscResult } from "../esc-publication-withdrawal/esc-publication-withdrawal-types";
import { FlightControllerPublicationWithdrawalError } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-errors";
import type { WithdrawPublishedFlightControllerResult } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-types";
import {
  FramePublicationWithdrawalError,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-errors";
import type {
  WithdrawPublishedFrameResult,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-types";
import {
  MotorPublicationWithdrawalError,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-errors";
import type {
  WithdrawPublishedMotorResult,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-types";
import type {
  ProviderProductComponentLifecycleService,
  ProviderProductComponentWithdrawalRequest,
  ProviderProductComponentWithdrawalRequestFor,
} from "../provider-product-component-lifecycle";
import {
  PropellerPublicationWithdrawalError,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-errors";
import type {
  WithdrawPublishedPropellerResult,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-types";
import type {
  AvailableComponentPublicationWithdrawalCategory,
} from "../component-publication-withdrawal-registry";
import {
  createProviderProductComponentPublicationWithdrawalRevalidationPaths,
  executeProviderProductComponentPublicationWithdrawalAction,
  PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE,
} from "./provider-product-component-publication-withdrawal-action";
import type {
  ExecuteProviderProductComponentPublicationWithdrawalActionInput,
  ProviderProductComponentPublicationWithdrawalActionState,
  ProviderProductComponentPublicationWithdrawalIdleActionState,
  ProviderProductComponentPublicationWithdrawnActionState,
} from "./provider-product-component-publication-withdrawal-action-types";

function frameResult(changed = true) {
  return {
    providerProductId: "provider-frame",
    publicationId: "publication-frame",
    publicComponentId: "component-frame",
    category: "frame",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "incorrect-data",
    changed,
    withdrawnAt: new Date("2026-07-20T10:00:00.000Z"),
  } as const;
}

function batteryResult(changed = true): WithdrawPublishedBatteryResult {
  return {
    providerProductId: "provider-battery",
    publicationId: "publication-battery",
    publicComponentId: "component-battery",
    category: "battery",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "incorrect-data",
    changed,
    withdrawnAt: new Date("2026-07-20T10:00:00.000Z"),
  };
}

function escResult(changed = true): WithdrawPublishedEscResult {
  return {
    providerProductId: "provider-esc",
    publicationId: "publication-esc",
    publicComponentId: "component-esc",
    category: "esc",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "other",
    changed,
    withdrawnAt: new Date("2026-07-20T10:00:00.000Z"),
  };
}

function flightControllerResult(
  changed = true,
): WithdrawPublishedFlightControllerResult {
  return {
    providerProductId: "provider-flight-controller",
    publicationId: "publication-flight-controller",
    publicComponentId: "component-flight-controller",
    category: "flight-controller",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "duplicate",
    changed,
    withdrawnAt: new Date("2026-07-20T10:00:00.000Z"),
  };
}

function motorResult() {
  return {
    ...frameResult(),
    providerProductId: "provider-motor",
    publicationId: "publication-motor",
    publicComponentId: "component-motor",
    category: "motor",
  } as const;
}

function propellerResult() {
  return {
    providerProductId: "provider-propeller",
    publicationId: "publication-propeller",
    publicComponentId: "component-propeller",
    publicationStatus: "withdrawn",
    catalogStatus: "withdrawn",
    changed: true,
  } as const;
}

function lifecycleDouble(
  implementation: (
    request: ProviderProductComponentWithdrawalRequest,
  ) => Promise<
    | ReturnType<typeof frameResult>
    | ReturnType<typeof motorResult>
    | ReturnType<typeof propellerResult>
    | WithdrawPublishedBatteryResult
    | WithdrawPublishedEscResult
    | WithdrawPublishedFlightControllerResult
  >,
) {
  return {
    executePublication: vi.fn(),
    executeWithdrawal: vi.fn(implementation),
  } as ProviderProductComponentLifecycleService;
}

function formData({
  confirmed = true,
  reasonCode = "incorrect-data",
  note,
}: {
  confirmed?: boolean;
  reasonCode?: string;
  note?: string;
} = {}) {
  const data = new FormData();

  if (confirmed) {
    data.set("confirmWithdrawal", "on");
  }
  data.set("reasonCode", reasonCode);
  if (note !== undefined) {
    data.set("note", note);
  }

  return data;
}

function input({
  category = "frame",
  providerProductId = "provider-frame",
  data = formData(),
  lifecycleService = lifecycleDouble(async () => frameResult()),
  publicComponentHref = "/builder/components/frame/frame-slug",
}: {
  category?: AvailableComponentPublicationWithdrawalCategory;
  providerProductId?: string;
  data?: FormData;
  lifecycleService?: ProviderProductComponentLifecycleService;
  publicComponentHref?: string | null;
} = {}): ExecuteProviderProductComponentPublicationWithdrawalActionInput {
  return {
    category,
    providerProductId,
    publicComponentHref,
    formData: data,
    lifecycleService,
  };
}

describe("generic component publication withdrawal contracts", () => {
  it("exposes the exact idle state", () => {
    expect(PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE).toEqual({
      kind: "idle",
    });
    expectTypeOf(PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE)
      .toEqualTypeOf<Readonly<{ kind: "idle" }>>();
  });

  it("correlates a withdrawn frame state", () => {
    type State = Extract<
      ProviderProductComponentPublicationWithdrawnActionState,
      { category: "frame" }
    >;
    expectTypeOf<State["result"]>().toEqualTypeOf<WithdrawPublishedFrameResult>();
  });

  it("correlates a withdrawn battery state", () => {
    type State = Extract<
      ProviderProductComponentPublicationWithdrawnActionState,
      { category: "battery" }
    >;
    expectTypeOf<State["result"]>().toEqualTypeOf<WithdrawPublishedBatteryResult>();
  });

  it("correlates a withdrawn esc state", () => {
    type State = Extract<
      ProviderProductComponentPublicationWithdrawnActionState,
      { category: "esc" }
    >;
    expectTypeOf<State["result"]>().toEqualTypeOf<WithdrawPublishedEscResult>();
  });

  it("correlates a withdrawn flight controller state", () => {
    type State = Extract<
      ProviderProductComponentPublicationWithdrawnActionState,
      { category: "flight-controller" }
    >;
    expectTypeOf<State["result"]>().toEqualTypeOf<
      WithdrawPublishedFlightControllerResult
    >();
  });

  it("correlates a withdrawn motor state", () => {
    type State = Extract<
      ProviderProductComponentPublicationWithdrawnActionState,
      { category: "motor" }
    >;
    expectTypeOf<State["result"]>().toEqualTypeOf<WithdrawPublishedMotorResult>();
  });

  it("correlates a withdrawn propeller state", () => {
    type State = Extract<
      ProviderProductComponentPublicationWithdrawnActionState,
      { category: "propeller" }
    >;
    expectTypeOf<State["result"]>().toEqualTypeOf<WithdrawPublishedPropellerResult>();
  });

  it("depends on the exact lifecycle service", () => {
    expectTypeOf<ExecuteProviderProductComponentPublicationWithdrawalActionInput["lifecycleService"]>()
      .toEqualTypeOf<ProviderProductComponentLifecycleService>();
  });

  it("requires the category as a server argument", () => {
    expectTypeOf<
      ExecuteProviderProductComponentPublicationWithdrawalActionInput["category"]
    >().toEqualTypeOf<AvailableComponentPublicationWithdrawalCategory>();
  });

  it("requires providerProductId as a server argument", () => {
    expectTypeOf<
      ExecuteProviderProductComponentPublicationWithdrawalActionInput[
        "providerProductId"
      ]
    >().toEqualTypeOf<string>();
  });

  it("keeps infrastructure out of action states and the pure input", () => {
    type Forbidden = "sql" | "runtime" | "repository" | "revalidatePath";
    type StateForbidden = Extract<
      Forbidden,
      keyof ProviderProductComponentPublicationWithdrawalActionState
    >;
    type InputForbidden = Extract<
      Forbidden,
      keyof ExecuteProviderProductComponentPublicationWithdrawalActionInput
    >;
    expectTypeOf<StateForbidden>().toEqualTypeOf<never>();
    expectTypeOf<InputForbidden>().toEqualTypeOf<never>();
  });
});

describe("generic component publication withdrawal execution", () => {
  it("refuses a missing confirmation", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({ data: formData({ confirmed: false }) }),
      );

    expect(result.state).toMatchObject({
      kind: "error",
      code: "confirmation-required",
    });
  });

  it("accepts the exact historical confirmation", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input(),
      );

    expect(result.state.kind).toBe("withdrawn");
  });

  it("does not call the lifecycle without confirmation", async () => {
    const lifecycleService = lifecycleDouble(async () => frameResult());

    await executeProviderProductComponentPublicationWithdrawalAction(
      input({
        data: formData({ confirmed: false }),
        lifecycleService,
      }),
    );

    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("requires the canonical confirmation before battery withdrawal", async () => {
    const lifecycleService = lifecycleDouble(async () => batteryResult());

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "battery",
          data: formData({ confirmed: false }),
          lifecycleService,
        }),
      );

    expect(result.state).toMatchObject({
      kind: "error",
      category: "battery",
      code: "confirmation-required",
    });
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("requires the canonical confirmation before esc withdrawal", async () => {
    const lifecycleService = lifecycleDouble(async () => escResult());

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "esc",
          providerProductId: "provider-esc",
          data: formData({ confirmed: false }),
          lifecycleService,
        }),
      );

    expect(result.state).toMatchObject({
      kind: "error",
      category: "esc",
      code: "confirmation-required",
    });
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("requires confirmation before flight controller withdrawal", async () => {
    const browserFormData = new FormData();
    browserFormData.set("reasonCode", "test-data");
    browserFormData.set("$ACTION_KEY", "k-flight-controller-withdrawal");
    const lifecycleService = lifecycleDouble(async () =>
      flightControllerResult(),
    );

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "flight-controller",
          providerProductId: "provider-flight-controller",
          data: browserFormData,
          lifecycleService,
        }),
      );

    expect(result.state).toMatchObject({
      kind: "error",
      category: "flight-controller",
      code: "confirmation-required",
    });
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("rejects a non-canonical flight controller confirmation safely", async () => {
    const browserFormData = new FormData();
    browserFormData.set("reasonCode", "test-data");
    browserFormData.set("confirmWithdrawal", "true");
    browserFormData.set("$ACTION_KEY", "k-sensitive-action-state");
    const lifecycleService = lifecycleDouble(async () =>
      flightControllerResult(),
    );

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "flight-controller",
          providerProductId: "provider-flight-controller",
          data: browserFormData,
          lifecycleService,
        }),
      );

    expect(result.state).toEqual({
      kind: "error",
      category: "flight-controller",
      code: "confirmation-required",
      message: "Confirmez explicitement le retrait du catalogue.",
    });
    expect(JSON.stringify(result.state)).not.toContain(
      "k-sensitive-action-state",
    );
    expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
  });

  it("calls executeWithdrawal exactly once", async () => {
    const lifecycleService = lifecycleDouble(async () => frameResult());

    await executeProviderProductComponentPublicationWithdrawalAction(
      input({ lifecycleService }),
    );

    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledTimes(1);
  });

  it("passes the exact frame category", async () => {
    const lifecycleService = lifecycleDouble(async () => frameResult());

    await executeProviderProductComponentPublicationWithdrawalAction(
      input({ lifecycleService }),
    );

    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith(
      expect.objectContaining({ category: "frame" }),
    );
  });

  it("passes the exact providerProductId", async () => {
    const lifecycleService = lifecycleDouble(async () => frameResult());

    await executeProviderProductComponentPublicationWithdrawalAction(
      input({
        providerProductId: "provider-exact",
        data: formData({ note: "ignored by frame" }),
        lifecycleService,
      }),
    );

    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "frame",
      executionArguments: {
        input: {
          providerProductId: "provider-exact",
          reasonCode: "incorrect-data",
        },
      },
    });
  });

  it("passes the historical withdrawal execution arguments", async () => {
    const lifecycleService = lifecycleDouble(async () => motorResult());

    await executeProviderProductComponentPublicationWithdrawalAction(
      input({
        category: "motor",
        providerProductId: "provider-motor",
        data: formData({
          reasonCode: "discontinued",
          note: "  Vérification interne  ",
        }),
        lifecycleService,
      }),
    );

    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "motor",
      executionArguments: {
        input: {
          providerProductId: "provider-motor",
          reasonCode: "discontinued",
          note: "Vérification interne",
        },
      },
    });

    const emptyNoteLifecycle = lifecycleDouble(async () => motorResult());

    await executeProviderProductComponentPublicationWithdrawalAction(
      input({
        category: "motor",
        providerProductId: "provider-motor",
        data: formData({ reasonCode: "discontinued", note: "   " }),
        lifecycleService: emptyNoteLifecycle,
      }),
    );

    expect(emptyNoteLifecycle.executeWithdrawal).toHaveBeenCalledWith({
      category: "motor",
      executionArguments: {
        input: {
          providerProductId: "provider-motor",
          reasonCode: "discontinued",
          note: null,
        },
      },
    });
  });

  it("passes exact note-free battery arguments after confirmation", async () => {
    const resultValue = batteryResult();
    const lifecycleService = lifecycleDouble(async () => resultValue);

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "battery",
          providerProductId: "provider-battery",
          publicComponentHref:
            "/builder/components/battery/battery-public-slug",
          data: formData(),
          lifecycleService,
        }),
      );

    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "battery",
      executionArguments: {
        input: {
          providerProductId: "provider-battery",
          reasonCode: "incorrect-data",
        },
      },
    });
    expect(result.state.kind === "withdrawn" && result.state.result).toBe(
      resultValue,
    );
    expect(result.revalidationPaths).toEqual([
      "/components",
      "/components/battery",
      "/builder/select/battery",
      "/review/provider-battery",
      "/review/provider-battery/publication",
      "/builder/components/battery/battery-public-slug",
    ]);
  });

  it("accepts React action transport metadata for battery", async () => {
    const data = formData({ reasonCode: "test-data" });
    data.set("$ACTION_REF_1", "opaque-reference");
    data.set("$ACTION_1:0", "opaque-bound-value");
    const resultValue = {
      ...batteryResult(),
      reasonCode: "test-data" as const,
    };
    const lifecycleService = lifecycleDouble(async () => resultValue);

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "battery",
          providerProductId: "provider-battery",
          data,
          lifecycleService,
        }),
      );

    expect(result.state.kind).toBe("withdrawn");
    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "battery",
      executionArguments: {
        input: {
          providerProductId: "provider-battery",
          reasonCode: "test-data",
        },
      },
    });
  });

  it("rejects note and other client-controlled battery fields safely", async () => {
    for (const [field, unsafeValue] of [
      ["note", "postgres://secret-note"],
      ["unexpectedField", "raw-client-payload"],
    ] as const) {
      const data = formData();
      data.set("$ACTION_REF_1", "opaque-reference");
      data.set(field, unsafeValue);
      const lifecycleService = lifecycleDouble(async () => batteryResult());

      const result =
        await executeProviderProductComponentPublicationWithdrawalAction(
          input({
            category: "battery",
            data,
            lifecycleService,
          }),
        );

      expect(result.state).toEqual({
        kind: "error",
        category: "battery",
        code: "invalid-input",
        message: "Le formulaire de retrait est invalide.",
      });
      expect(JSON.stringify(result.state)).not.toContain(unsafeValue);
      expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
    }
  });

  it("passes exact note-free esc arguments and revalidates server paths", async () => {
    const resultValue = escResult();
    const lifecycleService = lifecycleDouble(async () => resultValue);

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "esc",
          providerProductId: "provider-esc",
          publicComponentHref: "/builder/components/esc/esc-server-slug",
          data: formData({ reasonCode: "other" }),
          lifecycleService,
        }),
      );

    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "esc",
      executionArguments: {
        input: {
          providerProductId: "provider-esc",
          reasonCode: "other",
        },
      },
    });
    expect(result.state.kind === "withdrawn" && result.state.result).toBe(
      resultValue,
    );
    expect(result.revalidationPaths).toEqual([
      "/components",
      "/components/esc",
      "/builder/select/esc",
      "/review/provider-esc",
      "/review/provider-esc/publication",
      "/builder/components/esc/esc-server-slug",
    ]);
  });

  it("accepts React action transport metadata for esc", async () => {
    const data = formData({ reasonCode: "test-data" });
    data.set("$ACTION_REF_1", "opaque-reference");
    data.set("$ACTION_1:0", "opaque-bound-value");
    const resultValue = {
      ...escResult(),
      reasonCode: "test-data" as const,
    };
    const lifecycleService = lifecycleDouble(async () => resultValue);

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "esc",
          providerProductId: "provider-esc",
          data,
          lifecycleService,
        }),
      );

    expect(result.state.kind).toBe("withdrawn");
    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "esc",
      executionArguments: {
        input: {
          providerProductId: "provider-esc",
          reasonCode: "test-data",
        },
      },
    });
  });

  it("rejects note, server fields, and unknown esc fields safely", async () => {
    for (const field of [
      "note",
      "category",
      "providerProductId",
      "publicationId",
      "publicComponentId",
      "slug",
      "price",
      "marketOffer",
      "affiliateUrl",
      "status",
      "unexpectedField",
    ]) {
      const unsafeValue = `postgres://secret/${field}`;
      const data = formData({ reasonCode: "other" });
      data.set("$ACTION_REF_1", "opaque-reference");
      data.set(field, unsafeValue);
      const lifecycleService = lifecycleDouble(async () => escResult());

      const result =
        await executeProviderProductComponentPublicationWithdrawalAction(
          input({
            category: "esc",
            providerProductId: "provider-esc",
            data,
            lifecycleService,
          }),
        );

      expect(result.state).toEqual({
        kind: "error",
        category: "esc",
        code: "invalid-input",
        message: "Le formulaire de retrait est invalide.",
      });
      expect(JSON.stringify(result.state)).not.toContain(unsafeValue);
      expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
    }
  });

  it("returns no revalidation path for an unchanged esc withdrawal", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "esc",
          providerProductId: "provider-esc",
          lifecycleService: lifecycleDouble(async () => escResult(false)),
        }),
      );

    expect(result.state).toMatchObject({
      kind: "withdrawn",
      category: "esc",
      result: { changed: false },
    });
    expect(result.revalidationPaths).toEqual([]);
  });

  it("passes exact flight controller arguments and revalidates server paths", async () => {
    const resultValue = flightControllerResult();
    const lifecycleService = lifecycleDouble(async () => resultValue);

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "flight-controller",
          providerProductId: "provider-flight-controller",
          publicComponentHref:
            "/builder/components/flight-controller/server-slug",
          data: formData({ reasonCode: "duplicate" }),
          lifecycleService,
        }),
      );

    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "flight-controller",
      executionArguments: {
        input: {
          providerProductId: "provider-flight-controller",
          reasonCode: "duplicate",
        },
      },
    });
    expect(result.state.kind === "withdrawn" && result.state.result).toBe(
      resultValue,
    );
    expect(result.revalidationPaths).toEqual([
      "/components",
      "/components/flight-controller",
      "/builder/select/flight-controller",
      "/review/provider-flight-controller",
      "/review/provider-flight-controller/publication",
      "/builder/components/flight-controller/server-slug",
    ]);
  });

  it.each([
    {
      label: "business fields only",
      transportFields: [] as const,
    },
    {
      label: "one React action metadata field",
      transportFields: [["$ACTION_KEY", "opaque-action-key"]] as const,
    },
    {
      label: "multiple opaque React action metadata fields",
      transportFields: [
        ["$ACTION_REF_1", "opaque-reference"],
        ["$ACTION_1:0", "opaque-bound-value-zero"],
        ["$ACTION_1:1", "opaque-bound-value-one"],
      ] as const,
    },
  ])("accepts flight controller $label", async ({ transportFields }) => {
    const browserFormData = new FormData();
    browserFormData.set("reasonCode", "test-data");
    browserFormData.set("confirmWithdrawal", "on");
    for (const [field, value] of transportFields) {
      browserFormData.set(field, value);
    }
    const resultValue = {
      ...flightControllerResult(),
      reasonCode: "test-data" as const,
    };
    const lifecycleService = lifecycleDouble(async () => resultValue);

    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "flight-controller",
          providerProductId: "provider-flight-controller",
          publicComponentHref:
            "/builder/components/flight-controller/server-slug",
          data: browserFormData,
          lifecycleService,
        }),
      );

    expect(result.state).toEqual({
      kind: "withdrawn",
      category: "flight-controller",
      result: resultValue,
    });
    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "flight-controller",
      executionArguments: {
        input: {
          providerProductId: "provider-flight-controller",
          reasonCode: "test-data",
        },
      },
    });
    const publicResult = JSON.stringify(result);
    for (const [field, value] of transportFields) {
      expect(publicResult).not.toContain(field);
      expect(publicResult).not.toContain(value);
    }
  });

  it("rejects note and client-controlled flight controller fields safely", async () => {
    for (const field of [
      "note",
      "category",
      "providerProductId",
      "publicComponentHref",
      "publicationId",
      "publicComponentId",
      "slug",
      "price",
      "marketOffer",
      "affiliateUrl",
      "status",
      "unexpectedField",
    ]) {
      const unsafeValue = `postgres://secret/${field}`;
      const data = formData({ reasonCode: "duplicate" });
      data.set("$ACTION_REF_1", "opaque-reference");
      data.set(field, unsafeValue);
      const lifecycleService = lifecycleDouble(async () =>
        flightControllerResult(),
      );

      const result =
        await executeProviderProductComponentPublicationWithdrawalAction(
          input({
            category: "flight-controller",
            providerProductId: "provider-flight-controller",
            data,
            lifecycleService,
          }),
        );

      expect(result.state).toEqual({
        kind: "error",
        category: "flight-controller",
        code: "invalid-input",
        message: "Le formulaire de retrait est invalide.",
      });
      expect(JSON.stringify(result.state)).not.toContain(unsafeValue);
      expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
    }
  });

  it.each(["$ACTION", "ACTION_KEY", "$ACTIONX_KEY", "foo$ACTION_KEY"])(
    "rejects the lookalike transport field %s",
    async (field) => {
      const data = formData({ reasonCode: "test-data" });
      data.set("$ACTION_KEY", "opaque-action-key");
      data.set(field, "opaque-lookalike");
      const lifecycleService = lifecycleDouble(async () =>
        flightControllerResult(),
      );

      const result =
        await executeProviderProductComponentPublicationWithdrawalAction(
          input({
            category: "flight-controller",
            providerProductId: "provider-flight-controller",
            data,
            lifecycleService,
          }),
        );

      expect(result.state).toEqual({
        kind: "error",
        category: "flight-controller",
        code: "invalid-input",
        message: "Le formulaire de retrait est invalide.",
      });
      expect(JSON.stringify(result.state)).not.toContain("opaque-lookalike");
      expect(lifecycleService.executeWithdrawal).not.toHaveBeenCalled();
    },
  );

  it("returns no revalidation path for an unchanged flight controller withdrawal", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "flight-controller",
          providerProductId: "provider-flight-controller",
          data: formData({ reasonCode: "duplicate" }),
          lifecycleService: lifecycleDouble(async () =>
            flightControllerResult(false),
          ),
        }),
      );

    expect(result.state).toMatchObject({
      kind: "withdrawn",
      category: "flight-controller",
      result: { changed: false },
    });
    expect(result.revalidationPaths).toEqual([]);
  });

  it("preserves the frame result by identity", async () => {
    const resultValue = frameResult();
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({ lifecycleService: lifecycleDouble(async () => resultValue) }),
      );

    expect(result.state.kind === "withdrawn" && result.state.result).toBe(
      resultValue,
    );
  });

  it("preserves the motor result by identity", async () => {
    const resultValue = motorResult();
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "motor",
          providerProductId: "provider-motor",
          lifecycleService: lifecycleDouble(async () => resultValue),
        }),
      );

    expect(result.state.kind === "withdrawn" && result.state.result).toBe(
      resultValue,
    );
  });

  it("preserves the propeller result by identity", async () => {
    const resultValue = propellerResult();
    const lifecycleService = lifecycleDouble(async () => resultValue);
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "propeller",
          providerProductId: "provider-propeller",
          data: formData({ note: "ignored by propeller" }),
          lifecycleService,
        }),
      );

    expect(result.state.kind === "withdrawn" && result.state.result).toBe(
      resultValue,
    );
    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledWith({
      category: "propeller",
      executionArguments: {
        input: {
          providerProductId: "provider-propeller",
          reasonCode: "incorrect-data",
        },
      },
    });
  });

  it("returns the exact successful revalidation paths", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input(),
      );

    expect(result.revalidationPaths).toEqual([
      "/components",
      "/components/frame",
      "/builder/select/frame",
      "/review/provider-frame",
      "/review/provider-frame/publication",
      "/builder/components/frame/frame-slug",
    ]);
  });

  it("returns no revalidation path after a refusal", async () => {
    const refused =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({ data: formData({ confirmed: false }) }),
      );
    const unchanged =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          lifecycleService: lifecycleDouble(async () => frameResult(false)),
        }),
      );

    expect(refused.revalidationPaths).toEqual([]);
    expect(unchanged.revalidationPaths).toEqual([]);
  });
});

describe("generic component publication withdrawal error sanitation", () => {
  it("sanitizes a nominal battery error", async () => {
    const error = new BatteryPublicationWithdrawalError(
      "publication-not-published",
      "raw battery detail",
    );
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "battery",
          lifecycleService: lifecycleDouble(async () => {
            throw error;
          }),
        }),
      );

    expect(result.state).toEqual({
      kind: "error",
      category: "battery",
      code: "publication-not-published",
      message: "Aucune publication active ne peut être retirée.",
    });
  });

  it("sanitizes a nominal esc error", async () => {
    const unsafe = "postgres://secret/raw esc detail";
    const error = new EscPublicationWithdrawalError(
      "publication-not-published",
      unsafe,
    );
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "esc",
          providerProductId: "provider-esc",
          lifecycleService: lifecycleDouble(async () => {
            throw error;
          }),
        }),
      );

    expect(result.state).toEqual({
      kind: "error",
      category: "esc",
      code: "publication-not-published",
      message: "Aucune publication active ne peut être retirée.",
    });
    expect(JSON.stringify(result.state)).not.toContain(unsafe);
  });

  it("sanitizes a nominal flight controller error", async () => {
    const unsafe = "postgres://secret/raw flight controller detail";
    const error = new FlightControllerPublicationWithdrawalError(
      "repository-error",
      unsafe,
    );
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "flight-controller",
          providerProductId: "provider-flight-controller",
          lifecycleService: lifecycleDouble(async () => {
            throw error;
          }),
        }),
      );

    expect(result.state).toEqual({
      kind: "error",
      category: "flight-controller",
      code: "repository-error",
      message: "Retrait du composant impossible pour le moment.",
    });
    expect(JSON.stringify(result.state)).not.toContain(unsafe);
  });

  it("sanitizes a nominal frame error", async () => {
    const error = new FramePublicationWithdrawalError(
      "publication-not-published",
      "raw frame detail",
    );
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          lifecycleService: lifecycleDouble(async () => {
            throw error;
          }),
        }),
      );

    expect(result.state).toEqual({
      kind: "error",
      category: "frame",
      code: "publication-not-published",
      message: "Aucune publication active ne peut être retirée.",
    });
  });

  it("sanitizes a nominal motor error", async () => {
    const error = new MotorPublicationWithdrawalError(
      "public-component-not-found",
      "raw motor detail",
    );
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "motor",
          lifecycleService: lifecycleDouble(async () => {
            throw error;
          }),
        }),
      );

    expect(result.state).toMatchObject({
      kind: "error",
      category: "motor",
      message: "Le composant public lié est introuvable.",
    });
  });

  it("sanitizes a nominal propeller error", async () => {
    const error = new PropellerPublicationWithdrawalError(
      "publication-not-published",
      "raw propeller detail",
    );
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          category: "propeller",
          lifecycleService: lifecycleDouble(async () => {
            throw error;
          }),
        }),
      );

    expect(result.state).toMatchObject({
      kind: "error",
      category: "propeller",
      message: "Aucune publication active ne peut être retirée.",
    });
  });

  it("uses a generic state for an unknown error", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          lifecycleService: lifecycleDouble(async () => {
            throw new Error("database unavailable");
          }),
        }),
      );

    expect(result.state).toMatchObject({
      kind: "error",
      code: "withdrawal-failed",
      message: "Retrait du composant impossible pour le moment.",
    });
  });

  it("does not expose an unknown raw message", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          lifecycleService: lifecycleDouble(async () => {
            throw new Error("postgres://secret");
          }),
        }),
      );

    expect(JSON.stringify(result.state)).not.toContain("postgres://secret");
  });

  it("does not expose an error stack", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          lifecycleService: lifecycleDouble(async () => {
            throw new Error("with stack");
          }),
        }),
      );

    expect(result.state).not.toHaveProperty("stack");
  });

  it("stops after a lifecycle error", async () => {
    const lifecycleService = lifecycleDouble(async () => {
      throw new Error("stop");
    });

    await executeProviderProductComponentPublicationWithdrawalAction(
      input({ lifecycleService }),
    );

    expect(lifecycleService.executeWithdrawal).toHaveBeenCalledTimes(1);
    expect(lifecycleService.executePublication).not.toHaveBeenCalled();
  });

  it("returns no path after a lifecycle error", async () => {
    const result =
      await executeProviderProductComponentPublicationWithdrawalAction(
        input({
          lifecycleService: lifecycleDouble(async () => {
            throw new Error("stop");
          }),
        }),
      );

    expect(result.revalidationPaths).toEqual([]);
    expect(
      createProviderProductComponentPublicationWithdrawalRevalidationPaths,
    ).toBeTypeOf("function");
  });
});

expectTypeOf<ProviderProductComponentPublicationWithdrawalIdleActionState>()
  .toMatchTypeOf<ProviderProductComponentPublicationWithdrawalActionState>();
expectTypeOf<ProviderProductComponentWithdrawalRequestFor<"frame">>()
  .toMatchTypeOf<ProviderProductComponentWithdrawalRequest>();
