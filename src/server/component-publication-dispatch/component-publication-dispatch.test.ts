import {
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import {
  COMPONENT_PUBLICATION_CATEGORY_REGISTRY,
  ComponentPublicationRegistryError,
  type AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import {
  type BatteryPublicationRepository,
  type BatteryPublicationTransaction,
  type PublishBatteryProviderProductResult,
} from "../battery-publication";
import {
  publishBatteryProviderProduct,
} from "../battery-publication/battery-publication";
import {
  BatteryPublicationError,
} from "../battery-publication/battery-publication-errors";
import {
  type EscPublicationRepository,
  type EscPublicationTransaction,
  type PublishEscProviderProductResult,
} from "../esc-publication";
import { publishEscProviderProduct } from "../esc-publication/esc-publication";
import { EscPublicationError } from "../esc-publication/esc-publication-errors";
import type {
  FlightControllerPublicationRepository,
  FlightControllerPublicationTransaction,
  PublishFlightControllerProviderProductResult,
} from "../flight-controller-publication";
import { publishFlightControllerProviderProduct } from "../flight-controller-publication/flight-controller-publication";
import { FramePublicationError } from "../frame-publication/frame-publication-errors";
import { publishFrameProviderProduct } from "../frame-publication/frame-publication";
import type {
  FramePublicationRepository,
  FramePublicationTransaction,
  PublishFrameProviderProductResult,
} from "../frame-publication/frame-publication-types";
import { MotorPublicationError } from "../motor-publication/motor-publication-errors";
import { publishMotorProviderProduct } from "../motor-publication/motor-publication";
import type {
  MotorPublicationRepository,
  MotorPublicationTransaction,
  PublishMotorProviderProductResult,
} from "../motor-publication/motor-publication-types";
import { PropellerPublicationError } from "../propeller-publication/propeller-publication-errors";
import { publishPropellerProviderProduct } from "../propeller-publication/propeller-publication";
import type {
  PropellerPublicationRepository,
  PropellerPublicationTransaction,
  PublishPropellerProviderProductResult,
} from "../propeller-publication/propeller-publication-types";
import {
  publishRegisteredProviderProduct,
  resolveRegisteredComponentPublisher,
} from "./component-publication-dispatch";
import type {
  ComponentPublicationArguments,
  ComponentPublicationResult,
  RegisteredComponentPublicationRequest,
  RegisteredComponentPublicationRequestFor,
  RegisteredComponentPublicationResultFor,
} from "./component-publication-dispatch-types";

const publisherMocks = vi.hoisted(() => ({
  battery: vi.fn(),
  esc: vi.fn(),
  flightController: vi.fn(),
  frame: vi.fn(),
  motor: vi.fn(),
  propeller: vi.fn(),
}));

vi.mock("../battery-publication/battery-publication", () => ({
  publishBatteryProviderProduct: publisherMocks.battery,
}));
vi.mock("../battery-publication/battery-publication-errors", () => ({
  BatteryPublicationError: class BatteryPublicationError extends Error {
    constructor(
      readonly code: string,
      message: string,
    ) {
      super(message);
      this.name = "BatteryPublicationError";
    }
  },
}));
vi.mock("../esc-publication/esc-publication", () => ({
  publishEscProviderProduct: publisherMocks.esc,
}));
vi.mock("../flight-controller-publication/flight-controller-publication", () => ({
  publishFlightControllerProviderProduct: publisherMocks.flightController,
}));
vi.mock("../frame-publication/frame-publication", () => ({
  publishFrameProviderProduct: publisherMocks.frame,
}));
vi.mock("../motor-publication/motor-publication", () => ({
  publishMotorProviderProduct: publisherMocks.motor,
}));
vi.mock("../propeller-publication/propeller-publication", () => ({
  publishPropellerProviderProduct: publisherMocks.propeller,
}));

const unavailableCategoriesExceptBattery = [
  "gps-module",
  "buzzer",
] as const;

function createFrameRepository(): FramePublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: FramePublicationTransaction) => Promise<T>,
    ): Promise<T> {
      void operation;
      return Promise.reject(new Error("Repository must not run in this test."));
    },
  };
}

function createBatteryRepository(): BatteryPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: BatteryPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      void operation;
      return Promise.reject(new Error("Repository must not run in this test."));
    },
  };
}

function batteryArguments(): ComponentPublicationArguments<"battery"> {
  return {
    repository: createBatteryRepository(),
    input: {
      providerProductId: "provider-product-battery",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
    clock: { now: () => new Date("2026-07-19T10:00:00.000Z") },
  };
}

function createEscRepository(): EscPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: EscPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      void operation;
      return Promise.reject(new Error("Repository must not run in this test."));
    },
  };
}

function escArguments(): ComponentPublicationArguments<"esc"> {
  return {
    repository: createEscRepository(),
    input: {
      providerProductId: "provider-product-esc",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
    clock: { now: () => new Date("2026-07-19T10:00:00.000Z") },
  };
}

function createFlightControllerRepository(): FlightControllerPublicationRepository {
  return {
    withTransaction<T>(
      operation: (
        transaction: FlightControllerPublicationTransaction,
      ) => Promise<T>,
    ): Promise<T> {
      void operation;
      return Promise.reject(new Error("Repository must not run in this test."));
    },
  };
}

function flightControllerArguments(): ComponentPublicationArguments<"flight-controller"> {
  return {
    repository: createFlightControllerRepository(),
    input: {
      providerProductId: "provider-product-fc",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
    clock: { now: () => new Date("2026-07-19T10:00:00.000Z") },
  };
}

function createMotorRepository(): MotorPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: MotorPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      void operation;
      return Promise.reject(new Error("Repository must not run in this test."));
    },
  };
}

function createPropellerRepository(): PropellerPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: PropellerPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      void operation;
      return Promise.reject(new Error("Repository must not run in this test."));
    },
  };
}

function frameArguments(): ComponentPublicationArguments<"frame"> {
  return {
    repository: createFrameRepository(),
    input: {
      providerProductId: "provider-product-frame",
      overrides: {},
    },
    clock: { now: () => new Date("2026-07-19T10:00:00.000Z") },
  };
}

function motorArguments(): ComponentPublicationArguments<"motor"> {
  return {
    repository: createMotorRepository(),
    input: {
      providerProductId: "provider-product-motor",
      overrides: {},
    },
    clock: { now: () => new Date("2026-07-19T10:00:00.000Z") },
  };
}

function propellerArguments(): ComponentPublicationArguments<"propeller"> {
  return {
    repository: createPropellerRepository(),
    input: {
      providerProductId: "provider-product-propeller",
      overrides: {},
    },
    clock: { now: () => new Date("2026-07-19T10:00:00.000Z") },
  };
}

function frameResult(): PublishFrameProviderProductResult {
  return {
    providerProductId: "provider-product-frame",
    publicComponentId: "component-frame",
    publicationId: "publication-frame",
    category: "frame",
    slug: "frame-slug",
    publicationStatus: "published",
    componentCatalogStatus: "active",
    acknowledgedWarningCodes: [],
    changed: true,
  };
}

function batteryResult(): PublishBatteryProviderProductResult {
  return {
    providerProductId: "provider-product-battery",
    publicComponentId: "component-battery",
    publicationId: "publication-battery",
    category: "battery",
    slug: "battery-slug",
    publicationStatus: "published",
    componentCatalogStatus: "active",
    acknowledgedWarningCodes: [],
    changed: true,
  };
}

function escResult(): PublishEscProviderProductResult {
  return {
    providerProductId: "provider-product-esc",
    publicComponentId: "component-esc",
    publicationId: "publication-esc",
    category: "esc",
    slug: "esc-slug",
    publicationStatus: "published",
    componentCatalogStatus: "active",
    acknowledgedWarningCodes: [],
    changed: true,
  };
}

function flightControllerResult(): PublishFlightControllerProviderProductResult {
  return {
    providerProductId: "provider-product-fc",
    publicComponentId: "component-fc",
    publicationId: "publication-fc",
    category: "flight-controller",
    slug: "flight-controller-slug",
    publicationStatus: "published",
    componentCatalogStatus: "active",
    acknowledgedWarningCodes: [],
    changed: true,
  };
}

function motorResult(): PublishMotorProviderProductResult {
  return {
    providerProductId: "provider-product-motor",
    publicComponentId: "component-motor",
    publicationId: "publication-motor",
    category: "motor",
    slug: "motor-slug",
    publicationStatus: "published",
    componentCatalogStatus: "active",
    acknowledgedWarningCodes: [],
    changed: true,
  };
}

function propellerResult(): PublishPropellerProviderProductResult {
  return {
    providerProductId: "provider-product-propeller",
    publicComponentId: "component-propeller",
    publicComponentSlug: "propeller-slug",
    publicationId: "publication-propeller",
    publicationStatus: "published",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("component publication dispatch types", () => {
  it("keeps the available category union exactly correlated", () => {
    expectTypeOf<AvailableComponentPublicationCategory>().toEqualTypeOf<
      | "frame"
      | "motor"
      | "propeller"
      | "battery"
      | "fpv-camera"
      | "video-transmitter"
      | "video-antenna"
      | "radio-receiver"
      | "esc"
      | "flight-controller"
    >();
  });

  it("derives battery arguments and result from its publisher", () => {
    expectTypeOf<ComponentPublicationArguments<"battery">>().toEqualTypeOf<
      Parameters<typeof publishBatteryProviderProduct>[0]
    >();
    expectTypeOf<ComponentPublicationResult<"battery">>().toEqualTypeOf<
      Awaited<ReturnType<typeof publishBatteryProviderProduct>>
    >();
  });

  it("derives esc arguments and result from its publisher", () => {
    expectTypeOf<ComponentPublicationArguments<"esc">>().toEqualTypeOf<
      Parameters<typeof publishEscProviderProduct>[0]
    >();
    expectTypeOf<ComponentPublicationResult<"esc">>().toEqualTypeOf<
      Awaited<ReturnType<typeof publishEscProviderProduct>>
    >();
  });

  it("derives flight controller arguments and result from its publisher", () => {
    expectTypeOf<
      ComponentPublicationArguments<"flight-controller">
    >().toEqualTypeOf<
      Parameters<typeof publishFlightControllerProviderProduct>[0]
    >();
    expectTypeOf<
      ComponentPublicationResult<"flight-controller">
    >().toEqualTypeOf<
      Awaited<ReturnType<typeof publishFlightControllerProviderProduct>>
    >();
  });

  it("derives frame arguments from the historical frame wrapper", () => {
    expectTypeOf<ComponentPublicationArguments<"frame">>().toEqualTypeOf<
      Parameters<typeof publishFrameProviderProduct>[0]
    >();
  });

  it("derives motor arguments from the historical motor wrapper", () => {
    expectTypeOf<ComponentPublicationArguments<"motor">>().toEqualTypeOf<
      Parameters<typeof publishMotorProviderProduct>[0]
    >();
  });

  it("derives propeller arguments from the historical propeller wrapper", () => {
    expectTypeOf<ComponentPublicationArguments<"propeller">>().toEqualTypeOf<
      Parameters<typeof publishPropellerProviderProduct>[0]
    >();
  });

  it("derives all historical results from their wrappers", () => {
    expectTypeOf<ComponentPublicationResult<"frame">>().toEqualTypeOf<
      Awaited<ReturnType<typeof publishFrameProviderProduct>>
    >();
    expectTypeOf<ComponentPublicationResult<"motor">>().toEqualTypeOf<
      Awaited<ReturnType<typeof publishMotorProviderProduct>>
    >();
    expectTypeOf<ComponentPublicationResult<"propeller">>().toEqualTypeOf<
      Awaited<ReturnType<typeof publishPropellerProviderProduct>>
    >();
  });

  it("defines the exact exhaustive discriminated request union", () => {
    type ExpectedRequest =
      | Readonly<{
          category: "flight-controller";
          publicationArguments:
            ComponentPublicationArguments<"flight-controller">;
        }>
      | Readonly<{
          category: "esc";
          publicationArguments: ComponentPublicationArguments<"esc">;
        }>
      | Readonly<{
          category: "battery";
          publicationArguments: ComponentPublicationArguments<"battery">;
        }>
      | Readonly<{
          category: "fpv-camera";
          publicationArguments: ComponentPublicationArguments<"fpv-camera">;
        }>
      | Readonly<{
          category: "video-transmitter";
          publicationArguments: ComponentPublicationArguments<"video-transmitter">;
        }>
      | Readonly<{
          category: "video-antenna";
          publicationArguments: ComponentPublicationArguments<"video-antenna">;
        }>
      | Readonly<{
          category: "radio-receiver";
          publicationArguments: ComponentPublicationArguments<"radio-receiver">;
        }>
      | Readonly<{
          category: "frame";
          publicationArguments: ComponentPublicationArguments<"frame">;
        }>
      | Readonly<{
          category: "motor";
          publicationArguments: ComponentPublicationArguments<"motor">;
        }>
      | Readonly<{
          category: "propeller";
          publicationArguments: ComponentPublicationArguments<"propeller">;
        }>;

    expectTypeOf<RegisteredComponentPublicationRequest>().toEqualTypeOf<
      ExpectedRequest
    >();
  });

  it("derives each result from its discriminated request", () => {
    type FrameRequest = RegisteredComponentPublicationRequestFor<"frame">;
    type FrameDispatch =
      typeof publishRegisteredProviderProduct<FrameRequest>;

    expectTypeOf<
      RegisteredComponentPublicationResultFor<
        FrameRequest
      >
    >().toEqualTypeOf<ComponentPublicationResult<"frame">>();
    expectTypeOf<
      RegisteredComponentPublicationResultFor<
        RegisteredComponentPublicationRequestFor<"motor">
      >
    >().toEqualTypeOf<ComponentPublicationResult<"motor">>();
    expectTypeOf<
      RegisteredComponentPublicationResultFor<
        RegisteredComponentPublicationRequestFor<"propeller">
      >
    >().toEqualTypeOf<ComponentPublicationResult<"propeller">>();

    expectTypeOf<Parameters<FrameDispatch>[0]>().toEqualTypeOf<FrameRequest>();
    expectTypeOf<
      Awaited<ReturnType<FrameDispatch>>
    >().toEqualTypeOf<ComponentPublicationResult<"frame">>();
  });

  it("rejects mismatched and ambiguous category argument combinations by type", () => {
    type IsAssignable<From, To> = [From] extends [To] ? true : false;
    type FrameWithMotorArguments = {
      category: "frame";
      publicationArguments: ComponentPublicationArguments<"motor">;
    };
    type MotorWithPropellerArguments = {
      category: "motor";
      publicationArguments: ComponentPublicationArguments<"propeller">;
    };
    type PropellerWithFrameArguments = {
      category: "propeller";
      publicationArguments: ComponentPublicationArguments<"frame">;
    };
    type AmbiguousCategoryWithFrameArguments = {
      category: "frame" | "motor";
      publicationArguments: ComponentPublicationArguments<"frame">;
    };

    expectTypeOf<
      IsAssignable<
        FrameWithMotorArguments,
        RegisteredComponentPublicationRequest
      >
    >().toEqualTypeOf<false>();
    expectTypeOf<
      IsAssignable<
        MotorWithPropellerArguments,
        RegisteredComponentPublicationRequest
      >
    >().toEqualTypeOf<false>();
    expectTypeOf<
      IsAssignable<
        PropellerWithFrameArguments,
        RegisteredComponentPublicationRequest
      >
    >().toEqualTypeOf<false>();
    expectTypeOf<
      IsAssignable<
        AmbiguousCategoryWithFrameArguments,
        RegisteredComponentPublicationRequest
      >
    >().toEqualTypeOf<false>();
  });
});

describe("registered component publisher resolution", () => {
  it("resolves frame", () => {
    expect(resolveRegisteredComponentPublisher("frame")).toBe(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY.frame,
    );
    expectTypeOf(
      resolveRegisteredComponentPublisher("frame"),
    ).toEqualTypeOf<
      typeof COMPONENT_PUBLICATION_CATEGORY_REGISTRY.frame
    >();
  });

  it("resolves battery", () => {
    expect(resolveRegisteredComponentPublisher("battery")).toBe(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY.battery,
    );
  });

  it("resolves motor", () => {
    expect(resolveRegisteredComponentPublisher("motor")).toBe(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY.motor,
    );
  });

  it("resolves propeller", () => {
    expect(resolveRegisteredComponentPublisher("propeller")).toBe(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY.propeller,
    );
  });

  it("returns the exact available objects stored in the registry", () => {
    for (const category of ["battery", "frame", "motor", "propeller"] as const) {
      expect(resolveRegisteredComponentPublisher(category)).toBe(
        COMPONENT_PUBLICATION_CATEGORY_REGISTRY[category],
      );
    }
  });

  it("rejects the other unavailable categories", () => {
    for (const category of unavailableCategoriesExceptBattery) {
      expect(() => resolveRegisteredComponentPublisher(category)).toThrowError(
        new ComponentPublicationRegistryError(
          "publication-unavailable",
          "Publication indisponible pour cette categorie.",
        ),
      );
    }
  });

  it("rejects an arbitrary string without exposing it", () => {
    const unsafeCategory =
      "postgres://user:secret@remote.example/unsupported-category";

    try {
      resolveRegisteredComponentPublisher(unsafeCategory);
      throw new Error("Expected invalid-category.");
    } catch (error) {
      expect(error).toBeInstanceOf(ComponentPublicationRegistryError);
      expect(error).toMatchObject({ code: "invalid-category" });
      expect((error as Error).message).not.toContain(unsafeCategory);
    }
  });

  it("rejects null, numbers, objects, and arrays", () => {
    for (const value of [null, 42, {}, []]) {
      expect(() => resolveRegisteredComponentPublisher(value)).toThrowError(
        new ComponentPublicationRegistryError(
          "invalid-category",
          "Categorie de publication invalide.",
        ),
      );
    }
  });
});

describe("registered component publication execution", () => {
  it("routes flight-controller with exact arguments and result", async () => {
    const publicationArguments = flightControllerArguments();
    const result = flightControllerResult();
    publisherMocks.flightController.mockResolvedValue(result);

    await expect(
      publishRegisteredProviderProduct({
        category: "flight-controller",
        publicationArguments,
      }),
    ).resolves.toBe(result);
    expect(publisherMocks.flightController).toHaveBeenCalledExactlyOnceWith(
      publicationArguments,
    );
    expect(publisherMocks.battery).not.toHaveBeenCalled();
    expect(publisherMocks.esc).not.toHaveBeenCalled();
    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });

  it("routes esc with exact arguments and result only", async () => {
    const publicationArguments = escArguments();
    const result = escResult();
    publisherMocks.esc.mockResolvedValue(result);

    await expect(
      publishRegisteredProviderProduct({ category: "esc", publicationArguments }),
    ).resolves.toBe(result);
    expect(publisherMocks.esc).toHaveBeenCalledOnce();
    expect(publisherMocks.esc.mock.calls[0]?.[0]).toBe(publicationArguments);
    expect(publisherMocks.battery).not.toHaveBeenCalled();
    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });

  it("routes battery with exact arguments and result only", async () => {
    const publicationArguments = batteryArguments();
    const result = batteryResult();
    publisherMocks.battery.mockResolvedValue(result);

    await expect(
      publishRegisteredProviderProduct({
        category: "battery",
        publicationArguments,
      }),
    ).resolves.toBe(result);
    expect(publisherMocks.battery).toHaveBeenCalledOnce();
    expect(publisherMocks.battery.mock.calls[0]?.[0]).toBe(
      publicationArguments,
    );
    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });

  it("calls exactly the frame wrapper", async () => {
    publisherMocks.frame.mockResolvedValue(frameResult());

    await publishRegisteredProviderProduct({
      category: "frame",
      publicationArguments: frameArguments(),
    });

    expect(publisherMocks.frame).toHaveBeenCalledOnce();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });

  it("passes the exact same frame arguments object", async () => {
    const publicationArguments = frameArguments();
    publisherMocks.frame.mockResolvedValue(frameResult());

    await publishRegisteredProviderProduct({
      category: "frame",
      publicationArguments,
    });

    expect(publisherMocks.frame).toHaveBeenCalledWith(publicationArguments);
    expect(publisherMocks.frame.mock.calls[0]?.[0]).toBe(publicationArguments);
  });

  it("returns the exact frame result object", async () => {
    const result = frameResult();
    publisherMocks.frame.mockResolvedValue(result);

    await expect(
      publishRegisteredProviderProduct({
        category: "frame",
        publicationArguments: frameArguments(),
      }),
    ).resolves.toBe(result);
  });

  it("calls exactly the motor wrapper", async () => {
    publisherMocks.motor.mockResolvedValue(motorResult());

    await publishRegisteredProviderProduct({
      category: "motor",
      publicationArguments: motorArguments(),
    });

    expect(publisherMocks.motor).toHaveBeenCalledOnce();
    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });

  it("passes the exact same motor arguments object", async () => {
    const publicationArguments = motorArguments();
    publisherMocks.motor.mockResolvedValue(motorResult());

    await publishRegisteredProviderProduct({
      category: "motor",
      publicationArguments,
    });

    expect(publisherMocks.motor).toHaveBeenCalledWith(publicationArguments);
    expect(publisherMocks.motor.mock.calls[0]?.[0]).toBe(publicationArguments);
  });

  it("returns the exact motor result object", async () => {
    const result = motorResult();
    publisherMocks.motor.mockResolvedValue(result);

    await expect(
      publishRegisteredProviderProduct({
        category: "motor",
        publicationArguments: motorArguments(),
      }),
    ).resolves.toBe(result);
  });

  it("calls exactly the propeller wrapper", async () => {
    publisherMocks.propeller.mockResolvedValue(propellerResult());

    await publishRegisteredProviderProduct({
      category: "propeller",
      publicationArguments: propellerArguments(),
    });

    expect(publisherMocks.propeller).toHaveBeenCalledOnce();
    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
  });

  it("passes and returns the exact propeller objects", async () => {
    const publicationArguments = propellerArguments();
    const result = propellerResult();
    publisherMocks.propeller.mockResolvedValue(result);

    const actual = await publishRegisteredProviderProduct({
      category: "propeller",
      publicationArguments,
    });

    expect(publisherMocks.propeller.mock.calls[0]?.[0]).toBe(
      publicationArguments,
    );
    expect(actual).toBe(result);
  });
});

describe("registered component publication errors and effects", () => {
  it("preserves a flight-controller publisher error", async () => {
    const error = new Error("flight controller publication sentinel");
    publisherMocks.flightController.mockRejectedValue(error);

    await expect(
      publishRegisteredProviderProduct({
        category: "flight-controller",
        publicationArguments: flightControllerArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("preserves an EscPublicationError by identity", async () => {
    const error = new EscPublicationError("quality-blocked", "ESC bloqué.");
    publisherMocks.esc.mockRejectedValue(error);

    await expect(
      publishRegisteredProviderProduct({
        category: "esc",
        publicationArguments: escArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("preserves a BatteryPublicationError by identity", async () => {
    const error = new BatteryPublicationError(
      "quality-blocked",
      "Publication batterie bloquee.",
    );
    publisherMocks.battery.mockRejectedValue(error);

    await expect(
      publishRegisteredProviderProduct({
        category: "battery",
        publicationArguments: batteryArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("preserves a FramePublicationError by identity", async () => {
    const error = new FramePublicationError(
      "quality-blocked",
      "Publication frame bloquee.",
    );
    publisherMocks.frame.mockRejectedValue(error);

    await expect(
      publishRegisteredProviderProduct({
        category: "frame",
        publicationArguments: frameArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("preserves a MotorPublicationError by identity", async () => {
    const error = new MotorPublicationError(
      "quality-blocked",
      "Publication moteur bloquee.",
    );
    publisherMocks.motor.mockRejectedValue(error);

    await expect(
      publishRegisteredProviderProduct({
        category: "motor",
        publicationArguments: motorArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("preserves a PropellerPublicationError by identity", async () => {
    const error = new PropellerPublicationError(
      "publication-quality-blocked",
      "Publication propeller bloquee.",
    );
    publisherMocks.propeller.mockRejectedValue(error);

    await expect(
      publishRegisteredProviderProduct({
        category: "propeller",
        publicationArguments: propellerArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("preserves an already sanitized repository error", async () => {
    const error = new FramePublicationError(
      "repository-error",
      "Publication frame impossible.",
    );
    publisherMocks.frame.mockRejectedValue(error);

    await expect(
      publishRegisteredProviderProduct({
        category: "frame",
        publicationArguments: frameArguments(),
      }),
    ).rejects.toBe(error);
    expect(error.message).not.toMatch(/postgres:\/\/|SQL|secret|remote\.example/);
  });

  it("does not turn a spoofed error into a nominal domain error", async () => {
    const error = Object.assign(new Error("unsafe raw error"), {
      name: "FramePublicationError",
      code: "repository-error",
    });
    publisherMocks.frame.mockRejectedValue(error);

    await expect(
      publishRegisteredProviderProduct({
        category: "frame",
        publicationArguments: frameArguments(),
      }),
    ).rejects.toBe(error);
    expect(error).not.toBeInstanceOf(FramePublicationError);
  });

  it("never invokes a publisher while resolving definitions", () => {
    resolveRegisteredComponentPublisher("frame");
    resolveRegisteredComponentPublisher("battery");
    resolveRegisteredComponentPublisher("motor");
    resolveRegisteredComponentPublisher("propeller");

    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });

  it("does not invoke publishers while importing and reading the registry", async () => {
    vi.resetModules();

    const dispatchModule = await import("./component-publication-dispatch");
    const registryModule = await import(
      "../component-publication-registry/component-publication-registry"
    );

    expect(dispatchModule.resolveRegisteredComponentPublisher).toBeTypeOf(
      "function",
    );
    expect(registryModule.COMPONENT_PUBLICATION_CATEGORY_REGISTRY.frame).toBeDefined();
    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });

  it("rejects an unavailable category before any publisher call", () => {
    expect(() =>
      resolveRegisteredComponentPublisher("gps-module")
    ).toThrowError(
      ComponentPublicationRegistryError,
    );
    expect(publisherMocks.battery).not.toHaveBeenCalled();
    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });
});
