import {
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY,
  ComponentPublicationWithdrawalRegistryError,
  type AvailableComponentPublicationWithdrawalCategory,
} from "../component-publication-withdrawal-registry";
import { BatteryPublicationWithdrawalError } from "../battery-publication-withdrawal/battery-publication-withdrawal-errors";
import { withdrawPublishedBattery } from "../battery-publication-withdrawal/battery-publication-withdrawal";
import type {
  BatteryPublicationWithdrawalRepository,
  WithdrawPublishedBatteryResult,
} from "../battery-publication-withdrawal/battery-publication-withdrawal-types";
import { EscPublicationWithdrawalError } from "../esc-publication-withdrawal/esc-publication-withdrawal-errors";
import { withdrawPublishedEsc } from "../esc-publication-withdrawal/esc-publication-withdrawal";
import type {
  EscPublicationWithdrawalRepository,
  WithdrawPublishedEscResult,
} from "../esc-publication-withdrawal/esc-publication-withdrawal-types";
import { FlightControllerPublicationWithdrawalError } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-errors";
import { withdrawPublishedFlightController } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal";
import type {
  FlightControllerPublicationWithdrawalRepository,
  WithdrawPublishedFlightControllerResult,
} from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-types";
import {
  FramePublicationWithdrawalError,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-errors";
import { withdrawPublishedFrame } from "../frame-publication-withdrawal/frame-publication-withdrawal";
import type {
  FramePublicationWithdrawalRepository,
  WithdrawPublishedFrameResult,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-types";
import {
  MotorPublicationWithdrawalError,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-errors";
import { withdrawPublishedMotor } from "../motor-publication-withdrawal/motor-publication-withdrawal";
import type {
  MotorPublicationWithdrawalRepository,
  WithdrawPublishedMotorResult,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-types";
import {
  PropellerPublicationWithdrawalError,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-errors";
import { withdrawPublishedPropeller } from "../propeller-publication-withdrawal/propeller-publication-withdrawal";
import type {
  PropellerPublicationWithdrawalRepository,
  WithdrawPublishedPropellerResult,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-types";
import {
  resolveRegisteredComponentWithdrawal,
  withdrawRegisteredProviderProductPublication,
} from "./component-publication-withdrawal-dispatch";
import type {
  ComponentPublicationWithdrawalArguments,
  ComponentPublicationWithdrawalResult,
  RegisteredComponentPublicationWithdrawalRequest,
  RegisteredComponentPublicationWithdrawalRequestFor,
  RegisteredComponentPublicationWithdrawalResultFor,
} from "./component-publication-withdrawal-dispatch-types";

const withdrawalMocks = vi.hoisted(() => ({
  battery: vi.fn(),
  esc: vi.fn(),
  flightController: vi.fn(),
  frame: vi.fn(),
  motor: vi.fn(),
  propeller: vi.fn(),
}));

vi.mock("../battery-publication-withdrawal/battery-publication-withdrawal", () => ({
  withdrawPublishedBattery: withdrawalMocks.battery,
}));
vi.mock("../esc-publication-withdrawal/esc-publication-withdrawal", () => ({
  withdrawPublishedEsc: withdrawalMocks.esc,
}));
vi.mock(
  "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal",
  () => ({
    withdrawPublishedFlightController: withdrawalMocks.flightController,
  }),
);
vi.mock("../frame-publication-withdrawal/frame-publication-withdrawal", () => ({
  withdrawPublishedFrame: withdrawalMocks.frame,
}));
vi.mock("../motor-publication-withdrawal/motor-publication-withdrawal", () => ({
  withdrawPublishedMotor: withdrawalMocks.motor,
}));
vi.mock(
  "../propeller-publication-withdrawal/propeller-publication-withdrawal",
  () => ({
    withdrawPublishedPropeller: withdrawalMocks.propeller,
  }),
);

const withdrawnAt = new Date("2026-07-19T10:00:00.000Z");

function batteryArguments(): ComponentPublicationWithdrawalArguments<"battery"> {
  const repository: BatteryPublicationWithdrawalRepository = {
    async withTransaction<T>(): Promise<T> {
      throw new Error("Repository must not run in dispatcher tests.");
    },
  };

  return {
    repository,
    input: {
      providerProductId: "provider-product-battery",
      reasonCode: "incorrect-data",
    },
    clock: { now: () => withdrawnAt },
  };
}

function escArguments(): ComponentPublicationWithdrawalArguments<"esc"> {
  const repository: EscPublicationWithdrawalRepository = {
    async withTransaction<T>(): Promise<T> {
      throw new Error("Repository must not run in dispatcher tests.");
    },
  };

  return {
    repository,
    input: {
      providerProductId: "provider-product-esc",
      reasonCode: "other",
    },
    clock: { now: () => withdrawnAt },
  };
}

function flightControllerArguments(): ComponentPublicationWithdrawalArguments<"flight-controller"> {
  const repository: FlightControllerPublicationWithdrawalRepository = {
    async withTransaction<T>(): Promise<T> {
      throw new Error("Repository must not run in dispatcher tests.");
    },
  };

  return {
    repository,
    input: {
      providerProductId: "provider-product-flight-controller",
      reasonCode: "duplicate",
    },
    clock: { now: () => withdrawnAt },
  };
}

function frameArguments(): ComponentPublicationWithdrawalArguments<"frame"> {
  const repository: FramePublicationWithdrawalRepository = {
    async withTransaction<T>(): Promise<T> {
      throw new Error("Repository must not run in dispatcher tests.");
    },
  };

  return {
    repository,
    input: {
      providerProductId: "provider-product-frame",
      reasonCode: "test-data",
    },
    clock: { now: () => withdrawnAt },
  };
}

function motorArguments(): ComponentPublicationWithdrawalArguments<"motor"> {
  const repository: MotorPublicationWithdrawalRepository = {
    async withTransaction<T>(): Promise<T> {
      throw new Error("Repository must not run in dispatcher tests.");
    },
  };

  return {
    repository,
    input: {
      providerProductId: "provider-product-motor",
      reasonCode: "duplicate",
    },
    clock: { now: () => withdrawnAt },
  };
}

function propellerArguments(): ComponentPublicationWithdrawalArguments<"propeller"> {
  const repository: PropellerPublicationWithdrawalRepository = {
    async withTransaction<T>(): Promise<T> {
      throw new Error("Repository must not run in dispatcher tests.");
    },
  };

  return {
    repository,
    input: {
      providerProductId: "provider-product-propeller",
      reasonCode: "discontinued",
    },
    clock: { now: () => withdrawnAt },
  };
}

function frameResult(): WithdrawPublishedFrameResult {
  return {
    providerProductId: "provider-product-frame",
    publicationId: "publication-frame",
    publicComponentId: "component-frame",
    category: "frame",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "test-data",
    changed: true,
    withdrawnAt,
  };
}

function batteryResult(): WithdrawPublishedBatteryResult {
  return {
    providerProductId: "provider-product-battery",
    publicationId: "publication-battery",
    publicComponentId: "component-battery",
    category: "battery",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "incorrect-data",
    changed: true,
    withdrawnAt,
  };
}

function escResult(): WithdrawPublishedEscResult {
  return {
    providerProductId: "provider-product-esc",
    publicationId: "publication-esc",
    publicComponentId: "component-esc",
    category: "esc",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "other",
    changed: true,
    withdrawnAt,
  };
}

function flightControllerResult(): WithdrawPublishedFlightControllerResult {
  return {
    providerProductId: "provider-product-flight-controller",
    publicationId: "publication-flight-controller",
    publicComponentId: "component-flight-controller",
    category: "flight-controller",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "duplicate",
    changed: true,
    withdrawnAt,
  };
}

function motorResult(): WithdrawPublishedMotorResult {
  return {
    providerProductId: "provider-product-motor",
    publicationId: "publication-motor",
    publicComponentId: "component-motor",
    category: "motor",
    publicationStatus: "withdrawn",
    componentCatalogStatus: "withdrawn",
    reasonCode: "duplicate",
    changed: true,
    withdrawnAt,
  };
}

function propellerResult(): WithdrawPublishedPropellerResult {
  return {
    providerProductId: "provider-product-propeller",
    publicationId: "publication-propeller",
    publicComponentId: "component-propeller",
    publicationStatus: "withdrawn",
    catalogStatus: "withdrawn",
    changed: true,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("component publication withdrawal dispatch types", () => {
  it("keeps the available category union exact", () => {
    expectTypeOf<AvailableComponentPublicationWithdrawalCategory>().toEqualTypeOf<
      | "frame"
      | "motor"
      | "propeller"
      | "battery"
      | "esc"
      | "flight-controller"
    >();
  });

  it("derives battery arguments from the battery domain", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalArguments<"battery">
    >().toEqualTypeOf<Parameters<typeof withdrawPublishedBattery>[0]>();
    expectTypeOf<
      "note" extends keyof ComponentPublicationWithdrawalArguments<"battery">["input"]
        ? true
        : false
    >().toEqualTypeOf<false>();
  });

  it("derives esc arguments from the esc domain without a note", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalArguments<"esc">
    >().toEqualTypeOf<Parameters<typeof withdrawPublishedEsc>[0]>();
    expectTypeOf<
      "note" extends keyof ComponentPublicationWithdrawalArguments<"esc">["input"]
        ? true
        : false
    >().toEqualTypeOf<false>();
  });

  it("derives flight controller arguments without a note", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalArguments<"flight-controller">
    >().toEqualTypeOf<Parameters<typeof withdrawPublishedFlightController>[0]>();
    expectTypeOf<
      "note" extends keyof ComponentPublicationWithdrawalArguments<"flight-controller">["input"]
        ? true
        : false
    >().toEqualTypeOf<false>();
  });

  it("derives frame arguments from the frame facade", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalArguments<"frame">
    >().toEqualTypeOf<Parameters<typeof withdrawPublishedFrame>[0]>();
  });

  it("derives motor arguments from the historical motor facade", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalArguments<"motor">
    >().toEqualTypeOf<Parameters<typeof withdrawPublishedMotor>[0]>();
  });

  it("derives propeller arguments from the historical propeller facade", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalArguments<"propeller">
    >().toEqualTypeOf<Parameters<typeof withdrawPublishedPropeller>[0]>();
  });

  it("derives all historical results", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalResult<"battery">
    >().toEqualTypeOf<Awaited<ReturnType<typeof withdrawPublishedBattery>>>();
    expectTypeOf<
      ComponentPublicationWithdrawalResult<"esc">
    >().toEqualTypeOf<Awaited<ReturnType<typeof withdrawPublishedEsc>>>();
    expectTypeOf<
      ComponentPublicationWithdrawalResult<"flight-controller">
    >().toEqualTypeOf<
      Awaited<ReturnType<typeof withdrawPublishedFlightController>>
    >();
    expectTypeOf<
      ComponentPublicationWithdrawalResult<"frame">
    >().toEqualTypeOf<Awaited<ReturnType<typeof withdrawPublishedFrame>>>();
    expectTypeOf<
      ComponentPublicationWithdrawalResult<"motor">
    >().toEqualTypeOf<Awaited<ReturnType<typeof withdrawPublishedMotor>>>();
    expectTypeOf<
      ComponentPublicationWithdrawalResult<"propeller">
    >().toEqualTypeOf<Awaited<ReturnType<typeof withdrawPublishedPropeller>>>();
  });

  it("defines the exact discriminated withdrawal request", () => {
    type ServerCategory = Readonly<{ expectedCategory?: never }>;
    type ExpectedRequest =
      | Readonly<{
          category: "battery";
          withdrawalArguments: ComponentPublicationWithdrawalArguments<"battery"> &
            ServerCategory;
        }>
      | Readonly<{
          category: "esc";
          withdrawalArguments: ComponentPublicationWithdrawalArguments<"esc"> &
            ServerCategory;
        }>
      | Readonly<{
          category: "flight-controller";
          withdrawalArguments: ComponentPublicationWithdrawalArguments<"flight-controller"> &
            ServerCategory;
        }>
      | Readonly<{
          category: "frame";
          withdrawalArguments: ComponentPublicationWithdrawalArguments<"frame"> &
            ServerCategory;
        }>
      | Readonly<{
          category: "motor";
          withdrawalArguments: ComponentPublicationWithdrawalArguments<"motor"> &
            ServerCategory;
        }>
      | Readonly<{
          category: "propeller";
          withdrawalArguments: ComponentPublicationWithdrawalArguments<"propeller"> &
            ServerCategory;
        }>;

    expectTypeOf<
      RegisteredComponentPublicationWithdrawalRequest
    >().toEqualTypeOf<ExpectedRequest>();
  });

  it("derives the exact result from each request", () => {
    expectTypeOf<
      RegisteredComponentPublicationWithdrawalResultFor<
        RegisteredComponentPublicationWithdrawalRequestFor<"battery">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"battery">>();
    expectTypeOf<
      RegisteredComponentPublicationWithdrawalResultFor<
        RegisteredComponentPublicationWithdrawalRequestFor<"esc">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"esc">>();
    expectTypeOf<
      RegisteredComponentPublicationWithdrawalResultFor<
        RegisteredComponentPublicationWithdrawalRequestFor<"flight-controller">
      >
    >().toEqualTypeOf<
      ComponentPublicationWithdrawalResult<"flight-controller">
    >();
    expectTypeOf<
      RegisteredComponentPublicationWithdrawalResultFor<
        RegisteredComponentPublicationWithdrawalRequestFor<"frame">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"frame">>();
    expectTypeOf<
      RegisteredComponentPublicationWithdrawalResultFor<
        RegisteredComponentPublicationWithdrawalRequestFor<"motor">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"motor">>();
    expectTypeOf<
      RegisteredComponentPublicationWithdrawalResultFor<
        RegisteredComponentPublicationWithdrawalRequestFor<"propeller">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"propeller">>();
  });

  it("documents the real structural equality of frame and motor arguments", () => {
    type RawFrameArguments = Parameters<typeof withdrawPublishedFrame>[0];
    type RawMotorArguments = Parameters<typeof withdrawPublishedMotor>[0];

    expectTypeOf<RawFrameArguments>().toEqualTypeOf<RawMotorArguments>();
  });

  it("admits battery with its exact note-free request", () => {
    type IsAssignable<From, To> = [From] extends [To] ? true : false;
    type BatteryRequest = {
      category: "battery";
      withdrawalArguments: ComponentPublicationWithdrawalArguments<"battery">;
    };

    expectTypeOf<
      IsAssignable<
        BatteryRequest,
        RegisteredComponentPublicationWithdrawalRequest
      >
    >().toEqualTypeOf<true>();
  });

  it("admits esc with its exact note-free request", () => {
    type IsAssignable<From, To> = [From] extends [To] ? true : false;
    type EscRequest = {
      category: "esc";
      withdrawalArguments: ComponentPublicationWithdrawalArguments<"esc">;
    };

    expectTypeOf<
      IsAssignable<
        EscRequest,
        RegisteredComponentPublicationWithdrawalRequest
      >
    >().toEqualTypeOf<true>();
  });

  it("does not admit client supplied expectedCategory", () => {
    type IsAssignable<From, To> = [From] extends [To] ? true : false;
    type ClientControlledFrameRequest = {
      category: "frame";
      withdrawalArguments: Parameters<typeof withdrawPublishedFrame>[0] & {
        expectedCategory: "motor";
      };
    };

    expectTypeOf<
      IsAssignable<
        ClientControlledFrameRequest,
        RegisteredComponentPublicationWithdrawalRequest
      >
    >().toEqualTypeOf<false>();
  });
});

describe("registered component publication withdrawal execution", () => {
  it("routes battery with exact arguments and result identities", async () => {
    const withdrawalArguments = batteryArguments();
    const result = batteryResult();
    withdrawalMocks.battery.mockResolvedValueOnce(result);

    const actual = await withdrawRegisteredProviderProductPublication({
      category: "battery",
      withdrawalArguments,
    });

    expect(withdrawalMocks.battery).toHaveBeenCalledOnce();
    expect(withdrawalMocks.battery.mock.calls[0]?.[0]).toBe(
      withdrawalArguments,
    );
    expect(actual).toBe(result);
    expect(withdrawalMocks.frame).not.toHaveBeenCalled();
    expect(withdrawalMocks.motor).not.toHaveBeenCalled();
    expect(withdrawalMocks.propeller).not.toHaveBeenCalled();
  });

  it("propagates a battery withdrawal error by identity", async () => {
    const error = new BatteryPublicationWithdrawalError(
      "repository-error",
      "Retrait batterie impossible.",
    );
    withdrawalMocks.battery.mockRejectedValueOnce(error);

    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "battery",
        withdrawalArguments: batteryArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("routes esc with exact arguments and preserves result identity", async () => {
    const withdrawalArguments = escArguments();
    const result = escResult();
    withdrawalMocks.esc.mockResolvedValueOnce(result);

    const actual = await withdrawRegisteredProviderProductPublication({
      category: "esc",
      withdrawalArguments,
    });

    expect(withdrawalMocks.esc).toHaveBeenCalledOnce();
    expect(withdrawalMocks.esc.mock.calls[0]?.[0]).toBe(withdrawalArguments);
    expect(actual).toBe(result);
    expect(withdrawalMocks.battery).not.toHaveBeenCalled();
    expect(withdrawalMocks.frame).not.toHaveBeenCalled();
    expect(withdrawalMocks.motor).not.toHaveBeenCalled();
    expect(withdrawalMocks.propeller).not.toHaveBeenCalled();
  });

  it("propagates an esc withdrawal error by identity", async () => {
    const error = new EscPublicationWithdrawalError(
      "repository-error",
      "Retrait ESC impossible.",
    );
    withdrawalMocks.esc.mockRejectedValueOnce(error);

    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "esc",
        withdrawalArguments: escArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("routes flight controller with exact arguments and result identities", async () => {
    const withdrawalArguments = flightControllerArguments();
    const result = flightControllerResult();
    withdrawalMocks.flightController.mockResolvedValueOnce(result);

    const actual = await withdrawRegisteredProviderProductPublication({
      category: "flight-controller",
      withdrawalArguments,
    });

    expect(withdrawalMocks.flightController).toHaveBeenCalledOnce();
    expect(withdrawalMocks.flightController.mock.calls[0]?.[0]).toBe(
      withdrawalArguments,
    );
    expect(actual).toBe(result);
    expect(withdrawalMocks.battery).not.toHaveBeenCalled();
    expect(withdrawalMocks.esc).not.toHaveBeenCalled();
    expect(withdrawalMocks.frame).not.toHaveBeenCalled();
    expect(withdrawalMocks.motor).not.toHaveBeenCalled();
    expect(withdrawalMocks.propeller).not.toHaveBeenCalled();
  });

  it("propagates a flight controller withdrawal error by identity", async () => {
    const error = new FlightControllerPublicationWithdrawalError(
      "repository-error",
      "Retrait du contrôleur de vol impossible.",
    );
    withdrawalMocks.flightController.mockRejectedValueOnce(error);

    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "flight-controller",
        withdrawalArguments: flightControllerArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("calls exactly the frame facade", async () => {
    withdrawalMocks.frame.mockResolvedValue(frameResult());

    await withdrawRegisteredProviderProductPublication({
      category: "frame",
      withdrawalArguments: frameArguments(),
    });

    expect(withdrawalMocks.frame).toHaveBeenCalledOnce();
    expect(withdrawalMocks.motor).not.toHaveBeenCalled();
    expect(withdrawalMocks.propeller).not.toHaveBeenCalled();
  });

  it("passes the frame arguments by identity", async () => {
    const withdrawalArguments = frameArguments();
    withdrawalMocks.frame.mockResolvedValue(frameResult());

    await withdrawRegisteredProviderProductPublication({
      category: "frame",
      withdrawalArguments,
    });

    expect(withdrawalMocks.frame.mock.calls[0]?.[0]).toBe(withdrawalArguments);
  });

  it("returns the frame result by identity", async () => {
    const result = frameResult();
    withdrawalMocks.frame.mockResolvedValue(result);

    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "frame",
        withdrawalArguments: frameArguments(),
      }),
    ).resolves.toBe(result);
  });

  it("uses a runtime category union to select only its effective facade", async () => {
    function runtimeCategory(): "frame" | "motor" {
      return "motor";
    }

    const category = runtimeCategory();
    const withdrawalArguments = motorArguments();
    const result = motorResult();
    withdrawalMocks.motor.mockResolvedValue(result);

    let actual: WithdrawPublishedMotorResult | undefined;

    if (category === "frame") {
      withdrawalMocks.frame.mockResolvedValue(frameResult());
      await withdrawRegisteredProviderProductPublication({
        category,
        withdrawalArguments: frameArguments(),
      });
    } else {
      actual = await withdrawRegisteredProviderProductPublication({
        category,
        withdrawalArguments,
      });
    }

    expect(withdrawalMocks.motor).toHaveBeenCalledOnce();
    expect(withdrawalMocks.motor.mock.calls[0]?.[0]).toBe(withdrawalArguments);
    expect(actual).toBe(result);
    expect(withdrawalMocks.frame).not.toHaveBeenCalled();
    expect(withdrawalMocks.propeller).not.toHaveBeenCalled();
  });

  it("calls propeller and preserves its argument and result identities", async () => {
    const withdrawalArguments = propellerArguments();
    const result = propellerResult();
    withdrawalMocks.propeller.mockResolvedValue(result);

    const actual = await withdrawRegisteredProviderProductPublication({
      category: "propeller",
      withdrawalArguments,
    });

    expect(withdrawalMocks.propeller).toHaveBeenCalledOnce();
    expect(withdrawalMocks.propeller.mock.calls[0]?.[0]).toBe(
      withdrawalArguments,
    );
    expect(actual).toBe(result);
    expect(withdrawalMocks.frame).not.toHaveBeenCalled();
    expect(withdrawalMocks.motor).not.toHaveBeenCalled();
  });

  it("preserves all nominal facade errors by identity", async () => {
    const frameError = new FramePublicationWithdrawalError(
      "repository-error",
      "Retrait frame impossible.",
    );
    const motorError = new MotorPublicationWithdrawalError(
      "repository-error",
      "Retrait moteur impossible.",
    );
    const propellerError = new PropellerPublicationWithdrawalError(
      "repository-error",
      "Retrait propeller impossible.",
    );

    withdrawalMocks.frame.mockRejectedValueOnce(frameError);
    withdrawalMocks.motor.mockRejectedValueOnce(motorError);
    withdrawalMocks.propeller.mockRejectedValueOnce(propellerError);

    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "frame",
        withdrawalArguments: frameArguments(),
      }),
    ).rejects.toBe(frameError);
    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "motor",
        withdrawalArguments: motorArguments(),
      }),
    ).rejects.toBe(motorError);
    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "propeller",
        withdrawalArguments: propellerArguments(),
      }),
    ).rejects.toBe(propellerError);
  });

  it("preserves sanitized and spoofed errors without remapping", async () => {
    const sanitized = new FramePublicationWithdrawalError(
      "repository-error",
      "Retrait frame impossible.",
    );
    const spoofed = Object.assign(new Error("unsafe repository error"), {
      name: "FramePublicationWithdrawalError",
      code: "repository-error",
    });

    withdrawalMocks.frame
      .mockRejectedValueOnce(sanitized)
      .mockRejectedValueOnce(spoofed);

    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "frame",
        withdrawalArguments: frameArguments(),
      }),
    ).rejects.toBe(sanitized);
    await expect(
      withdrawRegisteredProviderProductPublication({
        category: "frame",
        withdrawalArguments: frameArguments(),
      }),
    ).rejects.toBe(spoofed);
    expect(spoofed).not.toBeInstanceOf(FramePublicationWithdrawalError);
  });

  it("never invokes a facade while resolving definitions", () => {
    expect(resolveRegisteredComponentWithdrawal("battery")).toBe(
      COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.battery,
    );
    expect(resolveRegisteredComponentWithdrawal("esc")).toBe(
      COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.esc,
    );
    expect(resolveRegisteredComponentWithdrawal("flight-controller")).toBe(
      COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY["flight-controller"],
    );
    expect(resolveRegisteredComponentWithdrawal("frame")).toBe(
      COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.frame,
    );
    expect(resolveRegisteredComponentWithdrawal("motor")).toBe(
      COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.motor,
    );
    expect(resolveRegisteredComponentWithdrawal("propeller")).toBe(
      COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.propeller,
    );
    expect(withdrawalMocks.frame).not.toHaveBeenCalled();
    expect(withdrawalMocks.motor).not.toHaveBeenCalled();
    expect(withdrawalMocks.propeller).not.toHaveBeenCalled();
    expect(withdrawalMocks.battery).not.toHaveBeenCalled();
    expect(withdrawalMocks.esc).not.toHaveBeenCalled();
    expect(withdrawalMocks.flightController).not.toHaveBeenCalled();
  });

  it("rejects unavailable categories before any facade call", () => {
    expect(() =>
      resolveRegisteredComponentWithdrawal("radio-receiver"),
    ).toThrowError(
      new ComponentPublicationWithdrawalRegistryError(
        "withdrawal-unavailable",
        "Retrait indisponible pour cette catégorie.",
      ),
    );
    expect(withdrawalMocks.frame).not.toHaveBeenCalled();
    expect(withdrawalMocks.motor).not.toHaveBeenCalled();
    expect(withdrawalMocks.propeller).not.toHaveBeenCalled();
    expect(withdrawalMocks.flightController).not.toHaveBeenCalled();
  });

  it("keeps runtime resolution canonical and payload-safe", () => {
    const unsafe = "postgres://secret@remote.example/not-a-category";

    expect(resolveRegisteredComponentWithdrawal("frame")).toBe(
      COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.frame,
    );
    try {
      resolveRegisteredComponentWithdrawal(unsafe);
      throw new Error("Expected invalid category.");
    } catch (error) {
      expect(error).toBeInstanceOf(
        ComponentPublicationWithdrawalRegistryError,
      );
      expect(error).toMatchObject({ code: "invalid-category" });
      expect((error as Error).message).not.toContain(unsafe);
    }
  });
});
