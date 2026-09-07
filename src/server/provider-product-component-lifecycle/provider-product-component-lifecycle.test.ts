import {
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import {
  type BatteryPublicationRepository,
  type BatteryPublicationTransaction,
  type PublishBatteryProviderProductResult,
} from "../battery-publication";
import {
  BatteryPublicationError,
} from "../battery-publication/battery-publication-errors";
import {
  type FpvCameraPublicationRepository,
  type FpvCameraPublicationTransaction,
} from "../fpv-camera-publication";
import type { VideoTransmitterPublicationRepository } from "../generic-component-publication-configs/video-transmitter-publication";
import type { VideoAntennaPublicationRepository } from "../generic-component-publication-configs/video-antenna-publication";
import type { DigitalVtxSystemPublicationRepository } from "../generic-component-publication-configs/digital-vtx-system-publication";
import type { RadioReceiverPublicationRepository } from "../generic-component-publication-configs/radio-receiver-publication";
import type { GpsModulePublicationRepository } from "../generic-component-publication-configs/gps-module-publication";
import type { BuzzerPublicationRepository } from "../generic-component-publication-configs/buzzer-publication";
import type { GenericPublicationTransaction } from "../generic-component-publication";
import type { VideoTransmitterSpecifications } from "../../features/catalog/video-transmitter-specifications";
import type { VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import type { DigitalVtxSystemSpecifications } from "../../features/catalog/digital-vtx-system-specifications";
import type { RadioReceiverSpecifications } from "../../features/catalog/radio-receiver-specifications";
import type { GpsModuleSpecifications } from "../../features/catalog/gps-module-specifications";
import type { BuzzerSpecifications } from "../../features/catalog/buzzer-specifications";
import type {
  EscPublicationRepository,
  EscPublicationTransaction,
  PublishEscProviderProductResult,
} from "../esc-publication";
import { EscPublicationError } from "../esc-publication/esc-publication-errors";
import type {
  FlightControllerPublicationRepository,
  FlightControllerPublicationTransaction,
  PublishFlightControllerProviderProductResult,
} from "../flight-controller-publication";
import { BatteryPublicationWithdrawalError } from "../battery-publication-withdrawal/battery-publication-withdrawal-errors";
import type {
  BatteryPublicationWithdrawalRepository,
  WithdrawPublishedBatteryResult,
} from "../battery-publication-withdrawal/battery-publication-withdrawal-types";
import { EscPublicationWithdrawalError } from "../esc-publication-withdrawal/esc-publication-withdrawal-errors";
import type {
  EscPublicationWithdrawalRepository,
  WithdrawPublishedEscResult,
} from "../esc-publication-withdrawal/esc-publication-withdrawal-types";
import { FlightControllerPublicationWithdrawalError } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-errors";
import type {
  FlightControllerPublicationWithdrawalRepository,
  WithdrawPublishedFlightControllerResult,
} from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal-types";
import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import { ComponentPublicationRegistryError } from "../component-publication-registry";
import type {
  ComponentPublicationArguments,
  ComponentPublicationResult,
} from "../component-publication-dispatch";
import type {
  AvailableComponentPublicationWithdrawalCategory,
} from "../component-publication-withdrawal-registry";
import {
  ComponentPublicationWithdrawalRegistryError,
} from "../component-publication-withdrawal-registry";
import type {
  ComponentPublicationWithdrawalArguments,
  ComponentPublicationWithdrawalResult,
} from "../component-publication-withdrawal-dispatch";
import { FramePublicationError } from "../frame-publication/frame-publication-errors";
import type {
  FramePublicationRepository,
  FramePublicationTransaction,
  PublishFrameProviderProductResult,
} from "../frame-publication/frame-publication-types";
import {
  FramePublicationWithdrawalError,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-errors";
import type {
  FramePublicationWithdrawalRepository,
  WithdrawPublishedFrameResult,
} from "../frame-publication-withdrawal/frame-publication-withdrawal-types";
import { MotorPublicationError } from "../motor-publication/motor-publication-errors";
import type {
  MotorPublicationRepository,
  MotorPublicationTransaction,
  PublishMotorProviderProductResult,
} from "../motor-publication/motor-publication-types";
import {
  MotorPublicationWithdrawalError,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-errors";
import type {
  MotorPublicationWithdrawalRepository,
  WithdrawPublishedMotorResult,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-types";
import { PropellerPublicationError } from "../propeller-publication/propeller-publication-errors";
import type {
  PropellerPublicationRepository,
  PropellerPublicationTransaction,
  PublishPropellerProviderProductResult,
} from "../propeller-publication/propeller-publication-types";
import {
  PropellerPublicationWithdrawalError,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-errors";
import type {
  PropellerPublicationWithdrawalRepository,
  WithdrawPublishedPropellerResult,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-types";
import {
  createProviderProductComponentLifecycleService,
} from "./provider-product-component-lifecycle";
import type {
  ComponentPublicationExecutionArguments,
  ComponentPublicationRepositoryFor,
  ComponentPublicationWithdrawalExecutionArguments,
  ComponentPublicationWithdrawalRepositoryFor,
  ProviderProductComponentLifecycleDependencies,
  ProviderProductComponentLifecycleService,
  ProviderProductComponentPublicationRequest,
  ProviderProductComponentPublicationRequestFor,
  ProviderProductComponentPublicationResultFor,
  ProviderProductComponentWithdrawalRequest,
  ProviderProductComponentWithdrawalRequestFor,
  ProviderProductComponentWithdrawalResultFor,
} from "./provider-product-component-lifecycle-types";

const dispatcherMocks = vi.hoisted(() => ({
  publish: vi.fn(),
  withdraw: vi.fn(),
}));

vi.mock("../component-publication-dispatch", () => ({
  publishRegisteredProviderProduct: dispatcherMocks.publish,
}));

vi.mock("../component-publication-withdrawal-dispatch", () => ({
  withdrawRegisteredProviderProductPublication: dispatcherMocks.withdraw,
}));

type IsAssignable<From, To> = [From] extends [To] ? true : false;

const repositoryExecutions = {
  batteryPublication: vi.fn(),
  fpvCameraPublication: vi.fn(),
  videoTransmitterPublication: vi.fn(),
  videoAntennaPublication: vi.fn(),
  digitalVtxSystemPublication: vi.fn(),
  radioReceiverPublication: vi.fn(),
  gpsModulePublication: vi.fn(),
  buzzerPublication: vi.fn(),
  escPublication: vi.fn(),
  flightControllerPublication: vi.fn(),
  framePublication: vi.fn(),
  motorPublication: vi.fn(),
  propellerPublication: vi.fn(),
  batteryWithdrawal: vi.fn(),
  escWithdrawal: vi.fn(),
  flightControllerWithdrawal: vi.fn(),
  frameWithdrawal: vi.fn(),
  motorWithdrawal: vi.fn(),
  propellerWithdrawal: vi.fn(),
};

function createBatteryPublicationRepository(): BatteryPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: BatteryPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.batteryPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createEscPublicationRepository(): EscPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: EscPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.escPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createFlightControllerPublicationRepository(): FlightControllerPublicationRepository {
  return {
    withTransaction<T>(
      operation: (
        transaction: FlightControllerPublicationTransaction,
      ) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.flightControllerPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createFpvCameraPublicationRepository(): FpvCameraPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: FpvCameraPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.fpvCameraPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createVideoTransmitterPublicationRepository(): VideoTransmitterPublicationRepository {
  return {
    withTransaction<T>(
      operation: (
        transaction: GenericPublicationTransaction<
          "video-transmitter",
          VideoTransmitterSpecifications
        >,
      ) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.videoTransmitterPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createVideoAntennaPublicationRepository(): VideoAntennaPublicationRepository {
  return {
    withTransaction<T>(
      operation: (
        transaction: GenericPublicationTransaction<
          "video-antenna",
          VideoAntennaSpecifications
        >,
      ) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.videoAntennaPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createDigitalVtxSystemPublicationRepository(): DigitalVtxSystemPublicationRepository {
  return {
    withTransaction<T>(
      operation: (
        transaction: GenericPublicationTransaction<
          "digital-vtx-system",
          DigitalVtxSystemSpecifications
        >,
      ) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.digitalVtxSystemPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createRadioReceiverPublicationRepository(): RadioReceiverPublicationRepository {
  return {
    withTransaction<T>(
      operation: (
        transaction: GenericPublicationTransaction<
          "radio-receiver",
          RadioReceiverSpecifications
        >,
      ) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.radioReceiverPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createGpsModulePublicationRepository(): GpsModulePublicationRepository {
  return {
    withTransaction<T>(
      operation: (
        transaction: GenericPublicationTransaction<
          "gps-module",
          GpsModuleSpecifications
        >,
      ) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.gpsModulePublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createBuzzerPublicationRepository(): BuzzerPublicationRepository {
  return {
    withTransaction<T>(
      operation: (
        transaction: GenericPublicationTransaction<"buzzer", BuzzerSpecifications>,
      ) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.buzzerPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createFramePublicationRepository(): FramePublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: FramePublicationTransaction) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.framePublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createMotorPublicationRepository(): MotorPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: MotorPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.motorPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createPropellerPublicationRepository(): PropellerPublicationRepository {
  return {
    withTransaction<T>(
      operation: (transaction: PropellerPublicationTransaction) => Promise<T>,
    ): Promise<T> {
      repositoryExecutions.propellerPublication();
      void operation;
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createWithdrawalRepository(
  execution: () => void,
): BatteryPublicationWithdrawalRepository {
  return {
    withTransaction<T>(): Promise<T> {
      execution();
      return Promise.reject(new Error("Repository must not execute."));
    },
  };
}

function createDependencies() {
  const repositories = {
    batteryPublication: createBatteryPublicationRepository(),
    fpvCameraPublication: createFpvCameraPublicationRepository(),
    videoTransmitterPublication: createVideoTransmitterPublicationRepository(),
    videoAntennaPublication: createVideoAntennaPublicationRepository(),
    digitalVtxSystemPublication: createDigitalVtxSystemPublicationRepository(),
    radioReceiverPublication: createRadioReceiverPublicationRepository(),
    gpsModulePublication: createGpsModulePublicationRepository(),
    buzzerPublication: createBuzzerPublicationRepository(),
    escPublication: createEscPublicationRepository(),
    flightControllerPublication: createFlightControllerPublicationRepository(),
    framePublication: createFramePublicationRepository(),
    motorPublication: createMotorPublicationRepository(),
    propellerPublication: createPropellerPublicationRepository(),
    batteryWithdrawal: createWithdrawalRepository(
      repositoryExecutions.batteryWithdrawal,
    ),
    escWithdrawal: createWithdrawalRepository(
      repositoryExecutions.escWithdrawal,
    ),
    flightControllerWithdrawal: createWithdrawalRepository(
      repositoryExecutions.flightControllerWithdrawal,
    ),
    frameWithdrawal: createWithdrawalRepository(
      repositoryExecutions.frameWithdrawal,
    ),
    motorWithdrawal: createWithdrawalRepository(
      repositoryExecutions.motorWithdrawal,
    ),
    propellerWithdrawal: createWithdrawalRepository(
      repositoryExecutions.propellerWithdrawal,
    ),
  };
  const dependencies: ProviderProductComponentLifecycleDependencies = {
    publicationRepositories: {
      battery: repositories.batteryPublication,
      "fpv-camera": repositories.fpvCameraPublication,
      "video-transmitter": repositories.videoTransmitterPublication,
      "video-antenna": repositories.videoAntennaPublication,
      "digital-vtx-system": repositories.digitalVtxSystemPublication,
      "radio-receiver": repositories.radioReceiverPublication,
      "gps-module": repositories.gpsModulePublication,
      buzzer: repositories.buzzerPublication,
      esc: repositories.escPublication,
      "flight-controller": repositories.flightControllerPublication,
      frame: repositories.framePublication,
      motor: repositories.motorPublication,
      propeller: repositories.propellerPublication,
    },
    withdrawalRepositories: {
      battery: repositories.batteryWithdrawal,
      esc: repositories.escWithdrawal,
      "flight-controller": repositories.flightControllerWithdrawal,
      frame: repositories.frameWithdrawal,
      motor: repositories.motorWithdrawal,
      propeller: repositories.propellerWithdrawal,
    },
  };

  return { dependencies, repositories };
}

const publishedAt = new Date("2026-07-19T10:00:00.000Z");
const withdrawnAt = new Date("2026-07-19T11:00:00.000Z");

function batteryPublicationExecutionArguments(): ComponentPublicationExecutionArguments<"battery"> {
  return {
    input: {
      providerProductId: "provider-product-battery",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
    clock: { now: () => publishedAt },
  };
}

function escPublicationExecutionArguments(): ComponentPublicationExecutionArguments<"esc"> {
  return {
    input: {
      providerProductId: "provider-product-esc",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
    clock: { now: () => publishedAt },
  };
}

function flightControllerPublicationExecutionArguments(): ComponentPublicationExecutionArguments<"flight-controller"> {
  return {
    input: {
      providerProductId: "provider-product-fc",
      overrides: {},
      acknowledgedQualityWarnings: [],
    },
    clock: { now: () => publishedAt },
  };
}

function framePublicationExecutionArguments(): ComponentPublicationExecutionArguments<"frame"> {
  return {
    input: {
      providerProductId: "provider-product-frame",
      overrides: {},
    },
    clock: { now: () => publishedAt },
  };
}

function motorPublicationExecutionArguments(): ComponentPublicationExecutionArguments<"motor"> {
  const acknowledgedQualityWarnings = [] as const;

  return {
    input: {
      providerProductId: "provider-product-motor",
      overrides: {},
      acknowledgedQualityWarnings,
      note: "internal motor note",
    },
    clock: { now: () => publishedAt },
  };
}

function propellerPublicationExecutionArguments(): ComponentPublicationExecutionArguments<"propeller"> {
  return {
    input: {
      providerProductId: "provider-product-propeller",
      overrides: {},
      acknowledgedQualityWarningCodes: [],
    },
    clock: { now: () => publishedAt },
  };
}

function frameWithdrawalExecutionArguments(): ComponentPublicationWithdrawalExecutionArguments<"frame"> {
  return {
    input: {
      providerProductId: "provider-product-frame",
      reasonCode: "test-data",
      note: "frame withdrawal note",
    },
    clock: { now: () => withdrawnAt },
  };
}

function batteryWithdrawalExecutionArguments(): ComponentPublicationWithdrawalExecutionArguments<"battery"> {
  return {
    input: {
      providerProductId: "provider-product-battery",
      reasonCode: "incorrect-data",
    },
    clock: { now: () => withdrawnAt },
  };
}

function escWithdrawalExecutionArguments(): ComponentPublicationWithdrawalExecutionArguments<"esc"> {
  return {
    input: {
      providerProductId: "provider-product-esc",
      reasonCode: "other",
    },
    clock: { now: () => withdrawnAt },
  };
}

function flightControllerWithdrawalExecutionArguments(): ComponentPublicationWithdrawalExecutionArguments<"flight-controller"> {
  return {
    input: {
      providerProductId: "provider-product-flight-controller",
      reasonCode: "duplicate",
    },
    clock: { now: () => withdrawnAt },
  };
}

function motorWithdrawalExecutionArguments(): ComponentPublicationWithdrawalExecutionArguments<"motor"> {
  return {
    input: {
      providerProductId: "provider-product-motor",
      reasonCode: "duplicate",
      note: "motor withdrawal note",
    },
    clock: { now: () => withdrawnAt },
  };
}

function propellerWithdrawalExecutionArguments(): ComponentPublicationWithdrawalExecutionArguments<"propeller"> {
  return {
    input: {
      providerProductId: "provider-product-propeller",
      reasonCode: "discontinued",
    },
    clock: { now: () => withdrawnAt },
  };
}

function framePublicationResult(): PublishFrameProviderProductResult {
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

function batteryPublicationResult(): PublishBatteryProviderProductResult {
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

function escPublicationResult(): PublishEscProviderProductResult {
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

function flightControllerPublicationResult(): PublishFlightControllerProviderProductResult {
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

function motorPublicationResult(): PublishMotorProviderProductResult {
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

function propellerPublicationResult(): PublishPropellerProviderProductResult {
  return {
    providerProductId: "provider-product-propeller",
    publicComponentId: "component-propeller",
    publicComponentSlug: "propeller-slug",
    publicationId: "publication-propeller",
    publicationStatus: "published",
  };
}

function frameWithdrawalResult(): WithdrawPublishedFrameResult {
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

function batteryWithdrawalResult(): WithdrawPublishedBatteryResult {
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

function escWithdrawalResult(): WithdrawPublishedEscResult {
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

function flightControllerWithdrawalResult(): WithdrawPublishedFlightControllerResult {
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

function motorWithdrawalResult(): WithdrawPublishedMotorResult {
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

function propellerWithdrawalResult(): WithdrawPublishedPropellerResult {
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

describe("provider product component lifecycle types and dependencies", () => {
  it("keeps the exact publication category union", () => {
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

  it("keeps the exact withdrawal category union", () => {
    expectTypeOf<
      AvailableComponentPublicationWithdrawalCategory
    >().toEqualTypeOf<
      | "frame"
      | "motor"
      | "propeller"
      | "battery"
      | "esc"
      | "flight-controller"
    >();
  });

  it("derives the frame publication repository", () => {
    expectTypeOf<
      ComponentPublicationRepositoryFor<"frame">
    >().toEqualTypeOf<FramePublicationRepository>();
  });

  it("derives the battery publication repository", () => {
    expectTypeOf<
      ComponentPublicationRepositoryFor<"battery">
    >().toEqualTypeOf<BatteryPublicationRepository>();
  });

  it("derives the esc publication repository", () => {
    expectTypeOf<ComponentPublicationRepositoryFor<"esc">>().toEqualTypeOf<
      EscPublicationRepository
    >();
  });

  it("derives the battery withdrawal repository", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalRepositoryFor<"battery">
    >().toEqualTypeOf<BatteryPublicationWithdrawalRepository>();
  });

  it("derives the esc withdrawal repository", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalRepositoryFor<"esc">
    >().toEqualTypeOf<EscPublicationWithdrawalRepository>();
  });

  it("derives the flight controller withdrawal repository", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalRepositoryFor<"flight-controller">
    >().toEqualTypeOf<FlightControllerPublicationWithdrawalRepository>();
  });

  it("derives the motor publication repository", () => {
    expectTypeOf<
      ComponentPublicationRepositoryFor<"motor">
    >().toEqualTypeOf<MotorPublicationRepository>();
  });

  it("derives the propeller publication repository", () => {
    expectTypeOf<
      ComponentPublicationRepositoryFor<"propeller">
    >().toEqualTypeOf<PropellerPublicationRepository>();
  });

  it("derives the frame withdrawal repository", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalRepositoryFor<"frame">
    >().toEqualTypeOf<FramePublicationWithdrawalRepository>();
  });

  it("derives the motor withdrawal repository", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalRepositoryFor<"motor">
    >().toEqualTypeOf<MotorPublicationWithdrawalRepository>();
  });

  it("derives the propeller withdrawal repository", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalRepositoryFor<"propeller">
    >().toEqualTypeOf<PropellerPublicationWithdrawalRepository>();
  });

  it("derives publication execution arguments without repositories", () => {
    expectTypeOf<
      ComponentPublicationExecutionArguments<"frame">
    >().toEqualTypeOf<Omit<ComponentPublicationArguments<"frame">, "repository">>();
    expectTypeOf<
      ComponentPublicationExecutionArguments<"motor">
    >().toEqualTypeOf<Omit<ComponentPublicationArguments<"motor">, "repository">>();
    expectTypeOf<
      ComponentPublicationExecutionArguments<"propeller">
    >().toEqualTypeOf<
      Omit<ComponentPublicationArguments<"propeller">, "repository">
    >();
    expectTypeOf<
      "repository" extends keyof ComponentPublicationExecutionArguments<"frame">
        ? true
        : false
    >().toEqualTypeOf<false>();
  });

  it("derives withdrawal execution arguments without server-only fields", () => {
    expectTypeOf<
      ComponentPublicationWithdrawalExecutionArguments<"frame">
    >().toEqualTypeOf<
      Omit<ComponentPublicationWithdrawalArguments<"frame">, "repository">
    >();
    expectTypeOf<
      "repository" extends keyof ComponentPublicationWithdrawalExecutionArguments<"frame">
        ? true
        : false
    >().toEqualTypeOf<false>();
    expectTypeOf<
      "expectedCategory" extends keyof ComponentPublicationWithdrawalExecutionArguments<"frame">
        ? true
        : false
    >().toEqualTypeOf<false>();
  });

  it("defines the exact discriminated publication request", () => {
    type ExpectedRequest =
      | Readonly<{
          category: "flight-controller";
          executionArguments:
            ComponentPublicationExecutionArguments<"flight-controller">;
        }>
      | Readonly<{
          category: "esc";
          executionArguments: ComponentPublicationExecutionArguments<"esc">;
        }>
      | Readonly<{
          category: "battery";
          executionArguments:
            ComponentPublicationExecutionArguments<"battery">;
        }>
      | Readonly<{
          category: "fpv-camera";
          executionArguments:
            ComponentPublicationExecutionArguments<"fpv-camera">;
        }>
      | Readonly<{
          category: "video-transmitter";
          executionArguments:
            ComponentPublicationExecutionArguments<"video-transmitter">;
        }>
      | Readonly<{
          category: "video-antenna";
          executionArguments:
            ComponentPublicationExecutionArguments<"video-antenna">;
        }>
      | Readonly<{
          category: "digital-vtx-system";
          executionArguments:
            ComponentPublicationExecutionArguments<"digital-vtx-system">;
        }>
      | Readonly<{
          category: "radio-receiver";
          executionArguments:
            ComponentPublicationExecutionArguments<"radio-receiver">;
        }>
      | Readonly<{
          category: "gps-module";
          executionArguments:
            ComponentPublicationExecutionArguments<"gps-module">;
        }>
      | Readonly<{
          category: "buzzer";
          executionArguments: ComponentPublicationExecutionArguments<"buzzer">;
        }>
      | Readonly<{
          category: "frame";
          executionArguments: ComponentPublicationExecutionArguments<"frame">;
        }>
      | Readonly<{
          category: "motor";
          executionArguments: ComponentPublicationExecutionArguments<"motor">;
        }>
      | Readonly<{
          category: "propeller";
          executionArguments:
            ComponentPublicationExecutionArguments<"propeller">;
        }>;

    expectTypeOf<
      ProviderProductComponentPublicationRequest
    >().toEqualTypeOf<ExpectedRequest>();
  });

  it("defines the exact discriminated withdrawal request", () => {
    type ExpectedRequest =
      | Readonly<{
          category: "battery";
          executionArguments:
            ComponentPublicationWithdrawalExecutionArguments<"battery">;
        }>
      | Readonly<{
          category: "esc";
          executionArguments:
            ComponentPublicationWithdrawalExecutionArguments<"esc">;
        }>
      | Readonly<{
          category: "flight-controller";
          executionArguments:
            ComponentPublicationWithdrawalExecutionArguments<"flight-controller">;
        }>
      | Readonly<{
          category: "frame";
          executionArguments:
            ComponentPublicationWithdrawalExecutionArguments<"frame">;
        }>
      | Readonly<{
          category: "motor";
          executionArguments:
            ComponentPublicationWithdrawalExecutionArguments<"motor">;
        }>
      | Readonly<{
          category: "propeller";
          executionArguments:
            ComponentPublicationWithdrawalExecutionArguments<"propeller">;
        }>;

    expectTypeOf<
      ProviderProductComponentWithdrawalRequest
    >().toEqualTypeOf<ExpectedRequest>();
  });

  it("derives exact publication and withdrawal results", () => {
    expectTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"frame">
      >
    >().toEqualTypeOf<ComponentPublicationResult<"frame">>();
    expectTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"motor">
      >
    >().toEqualTypeOf<ComponentPublicationResult<"motor">>();
    expectTypeOf<
      ProviderProductComponentPublicationResultFor<
        ProviderProductComponentPublicationRequestFor<"propeller">
      >
    >().toEqualTypeOf<ComponentPublicationResult<"propeller">>();
    expectTypeOf<
      ProviderProductComponentWithdrawalResultFor<
        ProviderProductComponentWithdrawalRequestFor<"battery">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"battery">>();
    expectTypeOf<
      ProviderProductComponentWithdrawalResultFor<
        ProviderProductComponentWithdrawalRequestFor<"esc">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"esc">>();
    expectTypeOf<
      ProviderProductComponentWithdrawalResultFor<
        ProviderProductComponentWithdrawalRequestFor<"flight-controller">
      >
    >().toEqualTypeOf<
      ComponentPublicationWithdrawalResult<"flight-controller">
    >();
    expectTypeOf<
      ProviderProductComponentWithdrawalResultFor<
        ProviderProductComponentWithdrawalRequestFor<"frame">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"frame">>();
    expectTypeOf<
      ProviderProductComponentWithdrawalResultFor<
        ProviderProductComponentWithdrawalRequestFor<"motor">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"motor">>();
    expectTypeOf<
      ProviderProductComponentWithdrawalResultFor<
        ProviderProductComponentWithdrawalRequestFor<"propeller">
      >
    >().toEqualTypeOf<ComponentPublicationWithdrawalResult<"propeller">>();
  });

  it("requires exhaustive dependency maps without unavailable categories", () => {
    type PublicationKeys =
      keyof ProviderProductComponentLifecycleDependencies["publicationRepositories"];
    type WithdrawalKeys =
      keyof ProviderProductComponentLifecycleDependencies["withdrawalRepositories"];
    type MissingFrameDependencies = Readonly<{
      publicationRepositories: Omit<
        ProviderProductComponentLifecycleDependencies["publicationRepositories"],
        "frame"
      >;
      withdrawalRepositories:
        ProviderProductComponentLifecycleDependencies["withdrawalRepositories"];
    }>;

    expectTypeOf<PublicationKeys>().toEqualTypeOf<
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
    expectTypeOf<WithdrawalKeys>().toEqualTypeOf<
      | "frame"
      | "motor"
      | "propeller"
      | "battery"
      | "esc"
      | "flight-controller"
    >();
    expectTypeOf<
      "battery" extends PublicationKeys ? true : false
    >().toEqualTypeOf<true>();
    expectTypeOf<
      "battery" extends WithdrawalKeys ? true : false
    >().toEqualTypeOf<true>();
    expectTypeOf<
      IsAssignable<
        MissingFrameDependencies,
        ProviderProductComponentLifecycleDependencies
      >
    >().toEqualTypeOf<false>();
  });
});

describe("provider product component lifecycle construction", () => {
  it("returns executePublication", () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );

    expect(typeof service.executePublication).toBe("function");
  });

  it("returns executeWithdrawal", () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );

    expect(typeof service.executeWithdrawal).toBe("function");
  });

  it("returns a readonly frozen service with exactly two operations", () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );

    expect(Object.keys(service)).toEqual([
      "executePublication",
      "executeWithdrawal",
    ]);
    expect(Object.isFrozen(service)).toBe(true);
    expectTypeOf(service).toEqualTypeOf<ProviderProductComponentLifecycleService>();
  });

  it("does not publish while constructing the service", () => {
    createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );

    expect(dispatcherMocks.publish).not.toHaveBeenCalled();
  });

  it("does not withdraw while constructing the service", () => {
    createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );

    expect(dispatcherMocks.withdraw).not.toHaveBeenCalled();
  });

  it("does not mutate the injected dependency maps", () => {
    const { dependencies, repositories } = createDependencies();
    const publicationKeys = Object.keys(dependencies.publicationRepositories);
    const withdrawalKeys = Object.keys(dependencies.withdrawalRepositories);

    createProviderProductComponentLifecycleService(dependencies);

    expect(Object.keys(dependencies.publicationRepositories)).toEqual(
      publicationKeys,
    );
    expect(Object.keys(dependencies.withdrawalRepositories)).toEqual(
      withdrawalKeys,
    );
    expect(dependencies.publicationRepositories.frame).toBe(
      repositories.framePublication,
    );
    expect(dependencies.withdrawalRepositories.propeller).toBe(
      repositories.propellerWithdrawal,
    );
  });
});

describe("provider product component lifecycle publication", () => {
  it("dispatches flight-controller with exact repository, input, clock, and result", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    const executionArguments = flightControllerPublicationExecutionArguments();
    const result = flightControllerPublicationResult();
    dispatcherMocks.publish.mockResolvedValueOnce(result);

    await expect(
      service.executePublication({
        category: "flight-controller",
        executionArguments,
      }),
    ).resolves.toBe(result);
    const dispatched = dispatcherMocks.publish.mock.calls[0]?.[0];
    expect(dispatched.category).toBe("flight-controller");
    expect(dispatched.publicationArguments.repository).toBe(
      repositories.flightControllerPublication,
    );
    expect(dispatched.publicationArguments.input).toBe(executionArguments.input);
    expect(dispatched.publicationArguments.clock).toBe(executionArguments.clock);
  });

  it("dispatches esc with its exact repository, input, clock, and result", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    const executionArguments = escPublicationExecutionArguments();
    const result = escPublicationResult();
    dispatcherMocks.publish.mockResolvedValueOnce(result);

    await expect(
      service.executePublication({ category: "esc", executionArguments }),
    ).resolves.toBe(result);
    const dispatched = dispatcherMocks.publish.mock.calls[0]?.[0];
    expect(dispatched.category).toBe("esc");
    expect(dispatched.publicationArguments.repository).toBe(
      repositories.escPublication,
    );
    expect(dispatched.publicationArguments.input).toBe(executionArguments.input);
    expect(dispatched.publicationArguments.clock).toBe(executionArguments.clock);
  });

  it("propagates an esc publication error by identity", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const error = new EscPublicationError("slug-conflict", "Slug ESC déjà utilisé.");
    dispatcherMocks.publish.mockRejectedValueOnce(error);

    await expect(
      service.executePublication({
        category: "esc",
        executionArguments: escPublicationExecutionArguments(),
      }),
    ).rejects.toBe(error);
  });

  it("dispatches battery with its exact repository, input, clock, and result", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    const executionArguments = batteryPublicationExecutionArguments();
    const result = batteryPublicationResult();
    dispatcherMocks.publish.mockResolvedValueOnce(result);

    await expect(
      service.executePublication({
        category: "battery",
        executionArguments,
      }),
    ).resolves.toBe(result);

    const dispatched = dispatcherMocks.publish.mock.calls[0]?.[0];
    expect(dispatched.category).toBe("battery");
    expect(dispatched.publicationArguments.repository).toBe(
      repositories.batteryPublication,
    );
    expect(dispatched.publicationArguments.input).toBe(
      executionArguments.input,
    );
    expect(dispatched.publicationArguments.clock).toBe(
      executionArguments.clock,
    );
  });

  it("dispatches flight controller with its exact repository, input, clock, and result", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    const executionArguments =
      flightControllerWithdrawalExecutionArguments();
    const result = flightControllerWithdrawalResult();
    dispatcherMocks.withdraw.mockResolvedValueOnce(result);

    await expect(
      service.executeWithdrawal({
        category: "flight-controller",
        executionArguments,
      }),
    ).resolves.toBe(result);

    const dispatched = dispatcherMocks.withdraw.mock.calls[0]?.[0];
    expect(dispatched.category).toBe("flight-controller");
    expect(dispatched.withdrawalArguments.repository).toBe(
      repositories.flightControllerWithdrawal,
    );
    expect(dispatched.withdrawalArguments.input).toBe(
      executionArguments.input,
    );
    expect(dispatched.withdrawalArguments.clock).toBe(
      executionArguments.clock,
    );
  });

  it("dispatches frame publication", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    dispatcherMocks.publish.mockResolvedValueOnce(framePublicationResult());

    await service.executePublication({
      category: "frame",
      executionArguments: framePublicationExecutionArguments(),
    });

    expect(dispatcherMocks.publish).toHaveBeenCalledOnce();
    expect(dispatcherMocks.publish.mock.calls[0]?.[0].category).toBe("frame");
  });

  it("injects the exact frame publication repository", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    dispatcherMocks.publish.mockResolvedValueOnce(framePublicationResult());

    await service.executePublication({
      category: "frame",
      executionArguments: framePublicationExecutionArguments(),
    });

    expect(
      dispatcherMocks.publish.mock.calls[0]?.[0].publicationArguments.repository,
    ).toBe(repositories.framePublication);
  });

  it("preserves frame input and clock identities", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const executionArguments = framePublicationExecutionArguments();
    dispatcherMocks.publish.mockResolvedValueOnce(framePublicationResult());

    await service.executePublication({
      category: "frame",
      executionArguments,
    });

    const dispatched =
      dispatcherMocks.publish.mock.calls[0]?.[0].publicationArguments;
    expect(dispatched.input).toBe(executionArguments.input);
    expect(dispatched.clock).toBe(executionArguments.clock);
  });

  it("returns the frame publication result by identity", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const result = framePublicationResult();
    dispatcherMocks.publish.mockResolvedValueOnce(result);

    await expect(
      service.executePublication({
        category: "frame",
        executionArguments: framePublicationExecutionArguments(),
      }),
    ).resolves.toBe(result);
  });

  it("injects only the motor publication repository", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    dispatcherMocks.publish.mockResolvedValueOnce(motorPublicationResult());

    await service.executePublication({
      category: "motor",
      executionArguments: motorPublicationExecutionArguments(),
    });

    const repository =
      dispatcherMocks.publish.mock.calls[0]?.[0].publicationArguments.repository;
    expect(repository).toBe(repositories.motorPublication);
    expect(repository).not.toBe(repositories.framePublication);
    expect(repository).not.toBe(repositories.propellerPublication);
  });

  it("preserves motor-specific publication arguments", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const executionArguments = motorPublicationExecutionArguments();
    const acknowledgements =
      executionArguments.input.acknowledgedQualityWarnings;
    dispatcherMocks.publish.mockResolvedValueOnce(motorPublicationResult());

    await service.executePublication({
      category: "motor",
      executionArguments,
    });

    const dispatched =
      dispatcherMocks.publish.mock.calls[0]?.[0].publicationArguments;
    expect(dispatched.input).toBe(executionArguments.input);
    expect(dispatched.input.acknowledgedQualityWarnings).toBe(acknowledgements);
    expect(dispatched.input.note).toBe("internal motor note");
  });

  it("injects only the propeller publication repository", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    const executionArguments = propellerPublicationExecutionArguments();
    dispatcherMocks.publish.mockResolvedValueOnce(propellerPublicationResult());

    await service.executePublication({
      category: "propeller",
      executionArguments,
    });

    const dispatched =
      dispatcherMocks.publish.mock.calls[0]?.[0].publicationArguments;
    expect(dispatched.repository).toBe(repositories.propellerPublication);
    expect(dispatched.input).toBe(executionArguments.input);
    expect(dispatched.clock).toBe(executionArguments.clock);
  });

  it("preserves publication errors by identity", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const cases = [
      {
        category: "battery" as const,
        executionArguments: batteryPublicationExecutionArguments(),
        error: new BatteryPublicationError(
          "repository-error",
          "safe battery",
        ),
      },
      {
        category: "frame" as const,
        executionArguments: framePublicationExecutionArguments(),
        error: new FramePublicationError("repository-error", "safe frame"),
      },
      {
        category: "motor" as const,
        executionArguments: motorPublicationExecutionArguments(),
        error: new MotorPublicationError("repository-error", "safe motor"),
      },
      {
        category: "propeller" as const,
        executionArguments: propellerPublicationExecutionArguments(),
        error: new PropellerPublicationError(
          "repository-error",
          "safe propeller",
        ),
      },
    ] as const;

    for (const testCase of cases) {
      dispatcherMocks.publish.mockRejectedValueOnce(testCase.error);

      await expect(
        service.executePublication(testCase),
      ).rejects.toBe(testCase.error);
    }

    const registryError = new ComponentPublicationRegistryError(
      "publication-unavailable",
      "safe registry",
    );
    dispatcherMocks.publish.mockRejectedValueOnce(registryError);
    await expect(
      service.executePublication({
        category: "frame",
        executionArguments: framePublicationExecutionArguments(),
      }),
    ).rejects.toBe(registryError);
  });
});

describe("provider product component lifecycle withdrawal", () => {
  it("dispatches battery with its exact repository, input, clock, and result", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    const executionArguments = batteryWithdrawalExecutionArguments();
    const result = batteryWithdrawalResult();
    dispatcherMocks.withdraw.mockResolvedValueOnce(result);

    await expect(
      service.executeWithdrawal({
        category: "battery",
        executionArguments,
      }),
    ).resolves.toBe(result);

    const dispatched = dispatcherMocks.withdraw.mock.calls[0]?.[0];
    expect(dispatched.category).toBe("battery");
    expect(dispatched.withdrawalArguments.repository).toBe(
      repositories.batteryWithdrawal,
    );
    expect(dispatched.withdrawalArguments.input).toBe(
      executionArguments.input,
    );
    expect(dispatched.withdrawalArguments.clock).toBe(
      executionArguments.clock,
    );
  });

  it("dispatches esc with its exact repository, input, clock, and result", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    const executionArguments = escWithdrawalExecutionArguments();
    const result = escWithdrawalResult();
    dispatcherMocks.withdraw.mockResolvedValueOnce(result);

    await expect(
      service.executeWithdrawal({ category: "esc", executionArguments }),
    ).resolves.toBe(result);

    const dispatched = dispatcherMocks.withdraw.mock.calls[0]?.[0];
    expect(dispatched.category).toBe("esc");
    expect(dispatched.withdrawalArguments.repository).toBe(
      repositories.escWithdrawal,
    );
    expect(dispatched.withdrawalArguments.input).toBe(
      executionArguments.input,
    );
    expect(dispatched.withdrawalArguments.clock).toBe(
      executionArguments.clock,
    );
  });

  it("dispatches frame withdrawal", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    dispatcherMocks.withdraw.mockResolvedValueOnce(frameWithdrawalResult());

    await service.executeWithdrawal({
      category: "frame",
      executionArguments: frameWithdrawalExecutionArguments(),
    });

    expect(dispatcherMocks.withdraw).toHaveBeenCalledOnce();
    expect(dispatcherMocks.withdraw.mock.calls[0]?.[0].category).toBe("frame");
  });

  it("injects the exact frame withdrawal repository", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    dispatcherMocks.withdraw.mockResolvedValueOnce(frameWithdrawalResult());

    await service.executeWithdrawal({
      category: "frame",
      executionArguments: frameWithdrawalExecutionArguments(),
    });

    expect(
      dispatcherMocks.withdraw.mock.calls[0]?.[0].withdrawalArguments.repository,
    ).toBe(repositories.frameWithdrawal);
  });

  it("preserves frame withdrawal input and clock identities", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const executionArguments = frameWithdrawalExecutionArguments();
    dispatcherMocks.withdraw.mockResolvedValueOnce(frameWithdrawalResult());

    await service.executeWithdrawal({
      category: "frame",
      executionArguments,
    });

    const dispatched =
      dispatcherMocks.withdraw.mock.calls[0]?.[0].withdrawalArguments;
    expect(dispatched.input).toBe(executionArguments.input);
    expect(dispatched.clock).toBe(executionArguments.clock);
  });

  it("returns the frame withdrawal result by identity", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const result = frameWithdrawalResult();
    dispatcherMocks.withdraw.mockResolvedValueOnce(result);

    await expect(
      service.executeWithdrawal({
        category: "frame",
        executionArguments: frameWithdrawalExecutionArguments(),
      }),
    ).resolves.toBe(result);
  });

  it("injects only the motor withdrawal repository", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    dispatcherMocks.withdraw.mockResolvedValueOnce(motorWithdrawalResult());

    await service.executeWithdrawal({
      category: "motor",
      executionArguments: motorWithdrawalExecutionArguments(),
    });

    const repository =
      dispatcherMocks.withdraw.mock.calls[0]?.[0].withdrawalArguments.repository;
    expect(repository).toBe(repositories.motorWithdrawal);
    expect(repository).not.toBe(repositories.frameWithdrawal);
    expect(repository).not.toBe(repositories.propellerWithdrawal);
  });

  it("preserves motor withdrawal note and reason", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const executionArguments = motorWithdrawalExecutionArguments();
    dispatcherMocks.withdraw.mockResolvedValueOnce(motorWithdrawalResult());

    await service.executeWithdrawal({
      category: "motor",
      executionArguments,
    });

    const dispatched =
      dispatcherMocks.withdraw.mock.calls[0]?.[0].withdrawalArguments;
    expect(dispatched.input).toBe(executionArguments.input);
    expect(dispatched.input.note).toBe("motor withdrawal note");
    expect(dispatched.input.reasonCode).toBe("duplicate");
  });

  it("injects only the propeller withdrawal repository", async () => {
    const { dependencies, repositories } = createDependencies();
    const service = createProviderProductComponentLifecycleService(dependencies);
    const executionArguments = propellerWithdrawalExecutionArguments();
    dispatcherMocks.withdraw.mockResolvedValueOnce(propellerWithdrawalResult());

    await service.executeWithdrawal({
      category: "propeller",
      executionArguments,
    });

    const dispatched =
      dispatcherMocks.withdraw.mock.calls[0]?.[0].withdrawalArguments;
    expect(dispatched.repository).toBe(repositories.propellerWithdrawal);
    expect(dispatched.input).toBe(executionArguments.input);
    expect(dispatched.clock).toBe(executionArguments.clock);
  });

  it("preserves withdrawal errors by identity", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const cases = [
      {
        category: "battery" as const,
        executionArguments: batteryWithdrawalExecutionArguments(),
        error: new BatteryPublicationWithdrawalError(
          "repository-error",
          "safe battery withdrawal",
        ),
      },
      {
        category: "esc" as const,
        executionArguments: escWithdrawalExecutionArguments(),
        error: new EscPublicationWithdrawalError(
          "repository-error",
          "safe esc withdrawal",
        ),
      },
      {
        category: "flight-controller" as const,
        executionArguments: flightControllerWithdrawalExecutionArguments(),
        error: new FlightControllerPublicationWithdrawalError(
          "repository-error",
          "safe flight controller withdrawal",
        ),
      },
      {
        category: "frame" as const,
        executionArguments: frameWithdrawalExecutionArguments(),
        error: new FramePublicationWithdrawalError(
          "repository-error",
          "safe frame withdrawal",
        ),
      },
      {
        category: "motor" as const,
        executionArguments: motorWithdrawalExecutionArguments(),
        error: new MotorPublicationWithdrawalError(
          "repository-error",
          "safe motor withdrawal",
        ),
      },
      {
        category: "propeller" as const,
        executionArguments: propellerWithdrawalExecutionArguments(),
        error: new PropellerPublicationWithdrawalError(
          "repository-error",
          "safe propeller withdrawal",
        ),
      },
    ] as const;

    for (const testCase of cases) {
      dispatcherMocks.withdraw.mockRejectedValueOnce(testCase.error);

      await expect(
        service.executeWithdrawal(testCase),
      ).rejects.toBe(testCase.error);
    }

    const registryError = new ComponentPublicationWithdrawalRegistryError(
      "withdrawal-unavailable",
      "safe registry",
    );
    dispatcherMocks.withdraw.mockRejectedValueOnce(registryError);
    await expect(
      service.executeWithdrawal({
        category: "frame",
        executionArguments: frameWithdrawalExecutionArguments(),
      }),
    ).rejects.toBe(registryError);
  });
});

describe("provider product component lifecycle effects and safety", () => {
  it("never calls the other dispatcher for an operation", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    dispatcherMocks.publish.mockResolvedValueOnce(framePublicationResult());
    await service.executePublication({
      category: "frame",
      executionArguments: framePublicationExecutionArguments(),
    });
    expect(dispatcherMocks.withdraw).not.toHaveBeenCalled();

    vi.clearAllMocks();
    dispatcherMocks.withdraw.mockResolvedValueOnce(frameWithdrawalResult());
    await service.executeWithdrawal({
      category: "frame",
      executionArguments: frameWithdrawalExecutionArguments(),
    });
    expect(dispatcherMocks.publish).not.toHaveBeenCalled();
  });

  it("does not execute injected repositories itself", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    dispatcherMocks.publish.mockResolvedValueOnce(framePublicationResult());
    dispatcherMocks.withdraw.mockResolvedValueOnce(motorWithdrawalResult());

    await service.executePublication({
      category: "frame",
      executionArguments: framePublicationExecutionArguments(),
    });
    await service.executeWithdrawal({
      category: "motor",
      executionArguments: motorWithdrawalExecutionArguments(),
    });

    for (const execution of Object.values(repositoryExecutions)) {
      expect(execution).not.toHaveBeenCalled();
    }
  });

  it("admits battery publication and battery withdrawal", () => {
    type BatteryPublicationRequest = {
      category: "battery";
      executionArguments: ComponentPublicationExecutionArguments<"battery">;
    };
    type BatteryWithdrawalRequest = {
      category: "battery";
      executionArguments:
        ComponentPublicationWithdrawalExecutionArguments<"battery">;
    };

    expectTypeOf<
      IsAssignable<
        BatteryPublicationRequest,
        ProviderProductComponentPublicationRequest
      >
    >().toEqualTypeOf<true>();
    expectTypeOf<
      IsAssignable<
        BatteryWithdrawalRequest,
        ProviderProductComponentWithdrawalRequest
      >
    >().toEqualTypeOf<true>();
  });

  it("does not create or enrich rejected errors with payload data", async () => {
    const service = createProviderProductComponentLifecycleService(
      createDependencies().dependencies,
    );
    const rejectedError = Object.assign(new Error("already sanitized"), {
      opaquePayload: "must-remain-opaque",
    });
    dispatcherMocks.publish.mockRejectedValueOnce(rejectedError);

    await expect(
      service.executePublication({
        category: "motor",
        executionArguments: motorPublicationExecutionArguments(),
      }),
    ).rejects.toBe(rejectedError);
    expect(rejectedError.message).toBe("already sanitized");
  });
});
