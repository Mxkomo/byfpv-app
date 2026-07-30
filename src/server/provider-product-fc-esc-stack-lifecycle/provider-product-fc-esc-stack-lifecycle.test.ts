import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import {
  FcEscStackPublicationError,
} from "../fc-esc-stack-publication/fc-esc-stack-publication-errors";
import type {
  PublishFcEscStackProviderProductInput,
  PublishFcEscStackProviderProductResult,
} from "../fc-esc-stack-publication/fc-esc-stack-publication";
import type { FcEscStackPublicationRepository } from "../fc-esc-stack-publication/fc-esc-stack-publication-repository-types";
import type { FcEscStackPublicationDraft } from "../fc-esc-stack-publication/fc-esc-stack-publication-types";
import {
  FcEscStackPublicationWithdrawalError,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-errors";
import type {
  FcEscStackPublicationWithdrawalRepository,
  WithdrawPublishedFcEscStackInput,
  WithdrawPublishedFcEscStackResult,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-types";
import {
  createProviderProductFcEscStackLifecycleService,
} from "./provider-product-fc-esc-stack-lifecycle";
import type {
  FcEscStackPublicationExecutionArguments,
  FcEscStackWithdrawalExecutionArguments,
  ProviderProductFcEscStackLifecycleDependencies,
  ProviderProductFcEscStackLifecycleService,
} from "./provider-product-fc-esc-stack-lifecycle-types";

const serviceMocks = vi.hoisted(() => ({
  publish: vi.fn(),
  withdraw: vi.fn(),
}));

vi.mock("../fc-esc-stack-publication/fc-esc-stack-publication", () => ({
  publishFcEscStackProviderProduct: serviceMocks.publish,
}));

vi.mock(
  "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal",
  () => ({
    withdrawPublishedFcEscStack: serviceMocks.withdraw,
  }),
);

const flightControllerSpecifications: FlightControllerSpecifications = {
  controller_type: "Standalone FC",
  mcu: "F405",
  gyro: "BMI270",
  uart_count: 5,
  motor_output_count: 8,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "Betaflight",
  has_osd: true,
  blackbox_storage_mb: 16,
  has_barometer: false,
  fc_weight_grams: 8,
};

const escSpecifications: EscSpecifications = {
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 50,
  burst_current_amps: 60,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "BLHeli_32",
  power_connector_type: "XT60",
  esc_weight_grams: 15,
};

function publicationDraft(): FcEscStackPublicationDraft {
  return {
    providerProductId: "provider-stack-1",
    bundleType: "fc-esc-stack",
    integrationMode: "two-board-stack",
    brand: "ByFPV",
    model: "F405 50A Stack",
    slug: "byfpv-f405-50a-stack",
    description: "A complete FC and ESC stack.",
    imageUrl: "https://example.com/stack.jpg",
    mountPatternMm: "30.5x30.5",
    fcEscConnection: "board-to-board",
    stackHeightMm: 13,
    totalWeightGrams: 23,
    items: [
      {
        role: "flight-controller",
        specifications: flightControllerSpecifications,
      },
      {
        role: "esc",
        specifications: escSpecifications,
      },
    ],
  };
}

function publicationInput(): PublishFcEscStackProviderProductInput {
  return {
    providerProductId: "provider-stack-1",
    draft: publicationDraft(),
  };
}

function withdrawalInput(): WithdrawPublishedFcEscStackInput {
  return {
    providerProductId: "provider-stack-1",
    reasonCode: "test-data",
    note: "Synthetic stack withdrawal.",
  };
}

function publicationResult(
  changed = true,
): PublishFcEscStackProviderProductResult {
  return {
    providerProductId: "provider-stack-1",
    publicationId: "publication-stack-1",
    publicBundleId: "bundle-stack-1",
    slug: "byfpv-f405-50a-stack",
    publicationStatus: "published",
    changed,
  };
}

const withdrawnAt = new Date("2026-07-23T13:00:00.000Z");

function withdrawalResult(
  changed = true,
): WithdrawPublishedFcEscStackResult {
  return {
    providerProductId: "provider-stack-1",
    publicationId: "publication-stack-1",
    publicBundleId: "bundle-stack-1",
    bundleType: "fc-esc-stack",
    publicationStatus: "withdrawn",
    bundleCatalogStatus: "withdrawn",
    reasonCode: "duplicate",
    withdrawnAt,
    changed,
  };
}

function publicationRepository(): FcEscStackPublicationRepository {
  return {
    publish: vi.fn(() =>
      Promise.reject(new Error("Repository must not execute directly.")),
    ),
  };
}

function withdrawalRepository(): FcEscStackPublicationWithdrawalRepository {
  return {
    withTransaction: vi.fn(() =>
      Promise.reject(new Error("Repository must not execute directly.")),
    ),
  };
}

function createDependencies(): ProviderProductFcEscStackLifecycleDependencies {
  return {
    publicationRepository: publicationRepository(),
    withdrawalRepository: withdrawalRepository(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("provider product FC ESC stack lifecycle contracts", () => {
  it("exposes exactly the two frozen lifecycle operations", () => {
    const dependencies = createDependencies();
    const lifecycle =
      createProviderProductFcEscStackLifecycleService(dependencies);

    expect(Object.keys(lifecycle).sort()).toEqual([
      "executePublication",
      "executeWithdrawal",
    ]);
    expect(lifecycle.executePublication).toBeTypeOf("function");
    expect(lifecycle.executeWithdrawal).toBeTypeOf("function");
    expect(Object.isFrozen(lifecycle)).toBe(true);
    expect(serviceMocks.publish).not.toHaveBeenCalled();
    expect(serviceMocks.withdraw).not.toHaveBeenCalled();
  });

  it("keeps exact readonly dependency and execution contracts", () => {
    expectTypeOf<
      keyof ProviderProductFcEscStackLifecycleDependencies
    >().toEqualTypeOf<"publicationRepository" | "withdrawalRepository">();
    expectTypeOf<
      FcEscStackPublicationExecutionArguments["input"]
    >().toEqualTypeOf<PublishFcEscStackProviderProductInput>();
    expectTypeOf<
      FcEscStackWithdrawalExecutionArguments["input"]
    >().toEqualTypeOf<WithdrawPublishedFcEscStackInput>();
    expectTypeOf<
      ReturnType<
        ProviderProductFcEscStackLifecycleService["executePublication"]
      >
    >().toEqualTypeOf<Promise<PublishFcEscStackProviderProductResult>>();
    expectTypeOf<
      ReturnType<
        ProviderProductFcEscStackLifecycleService["executeWithdrawal"]
      >
    >().toEqualTypeOf<Promise<WithdrawPublishedFcEscStackResult>>();
  });

  it("does not mutate injected dependencies during construction", () => {
    const dependencies = createDependencies();
    const publication = dependencies.publicationRepository;
    const withdrawal = dependencies.withdrawalRepository;

    createProviderProductFcEscStackLifecycleService(dependencies);

    expect(dependencies).toEqual({
      publicationRepository: publication,
      withdrawalRepository: withdrawal,
    });
  });
});

describe("FC ESC stack publication lifecycle operation", () => {
  it("forwards the exact publication repository, input, and clock once", async () => {
    const dependencies = createDependencies();
    const lifecycle =
      createProviderProductFcEscStackLifecycleService(dependencies);
    const input = publicationInput();
    const clock = { now: () => new Date("2026-07-23T12:00:00.000Z") };
    const result = publicationResult();
    serviceMocks.publish.mockResolvedValueOnce(result);

    await expect(
      lifecycle.executePublication({ input, clock }),
    ).resolves.toBe(result);
    expect(serviceMocks.publish).toHaveBeenCalledOnce();
    expect(serviceMocks.publish).toHaveBeenCalledWith({
      repository: dependencies.publicationRepository,
      input,
      clock,
    });
    expect(serviceMocks.withdraw).not.toHaveBeenCalled();
  });

  it("does not create a publication clock when none is provided", async () => {
    const dependencies = createDependencies();
    const lifecycle =
      createProviderProductFcEscStackLifecycleService(dependencies);
    const input = publicationInput();
    serviceMocks.publish.mockResolvedValueOnce(publicationResult());

    await lifecycle.executePublication({ input });

    expect(serviceMocks.publish).toHaveBeenCalledWith({
      repository: dependencies.publicationRepository,
      input,
    });
  });

  it("preserves an unchanged publication result", async () => {
    const lifecycle = createProviderProductFcEscStackLifecycleService(
      createDependencies(),
    );
    const result = publicationResult(false);
    serviceMocks.publish.mockResolvedValueOnce(result);

    await expect(
      lifecycle.executePublication({ input: publicationInput() }),
    ).resolves.toBe(result);
    expect(result.changed).toBe(false);
  });

  it("preserves publication errors by identity", async () => {
    const lifecycle = createProviderProductFcEscStackLifecycleService(
      createDependencies(),
    );
    const error = new FcEscStackPublicationError(
      "bundle-slug-conflict",
      "Une stack publique utilise déjà ce slug.",
    );
    serviceMocks.publish.mockRejectedValueOnce(error);

    await expect(
      lifecycle.executePublication({ input: publicationInput() }),
    ).rejects.toBe(error);
  });
});

describe("FC ESC stack withdrawal lifecycle operation", () => {
  it("forwards the exact withdrawal repository, input, and clock once", async () => {
    const dependencies = createDependencies();
    const lifecycle =
      createProviderProductFcEscStackLifecycleService(dependencies);
    const input = withdrawalInput();
    const clock = { now: () => withdrawnAt };
    const result = withdrawalResult();
    serviceMocks.withdraw.mockResolvedValueOnce(result);

    await expect(
      lifecycle.executeWithdrawal({ input, clock }),
    ).resolves.toBe(result);
    expect(serviceMocks.withdraw).toHaveBeenCalledOnce();
    expect(serviceMocks.withdraw).toHaveBeenCalledWith({
      repository: dependencies.withdrawalRepository,
      input,
      clock,
    });
    expect(serviceMocks.publish).not.toHaveBeenCalled();
  });

  it("does not create a withdrawal clock when none is provided", async () => {
    const dependencies = createDependencies();
    const lifecycle =
      createProviderProductFcEscStackLifecycleService(dependencies);
    const input = withdrawalInput();
    serviceMocks.withdraw.mockResolvedValueOnce(withdrawalResult());

    await lifecycle.executeWithdrawal({ input });

    expect(serviceMocks.withdraw).toHaveBeenCalledWith({
      repository: dependencies.withdrawalRepository,
      input,
    });
  });

  it("preserves historical idempotent withdrawal data", async () => {
    const lifecycle = createProviderProductFcEscStackLifecycleService(
      createDependencies(),
    );
    const result = withdrawalResult(false);
    serviceMocks.withdraw.mockResolvedValueOnce(result);

    await expect(
      lifecycle.executeWithdrawal({ input: withdrawalInput() }),
    ).resolves.toBe(result);
    expect(result).toMatchObject({
      changed: false,
      reasonCode: "duplicate",
      withdrawnAt,
    });
  });

  it("preserves withdrawal errors by identity", async () => {
    const lifecycle = createProviderProductFcEscStackLifecycleService(
      createDependencies(),
    );
    const error = new FcEscStackPublicationWithdrawalError(
      "invalid-bundle-state",
      "État de la stack publique incohérent.",
    );
    serviceMocks.withdraw.mockRejectedValueOnce(error);

    await expect(
      lifecycle.executeWithdrawal({ input: withdrawalInput() }),
    ).rejects.toBe(error);
  });
});
