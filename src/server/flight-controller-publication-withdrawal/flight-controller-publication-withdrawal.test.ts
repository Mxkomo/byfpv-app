import { describe, expect, expectTypeOf, it, vi } from "vitest";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
} from "../provider-product-publication/provider-product-publication-types";
import {
  createInMemoryComponentPublicationWithdrawalRepository,
  type ComponentPublicationWithdrawalPublicComponent,
} from "../component-publication-withdrawal";
import { FlightControllerPublicationWithdrawalError } from "./flight-controller-publication-withdrawal-errors";
import {
  FLIGHT_CONTROLLER_PUBLICATION_WITHDRAWAL_REASONS,
  type FlightControllerPublicationWithdrawalRepository,
  type WithdrawPublishedFlightControllerInput,
} from "./flight-controller-publication-withdrawal-types";
import { withdrawPublishedFlightController } from "./flight-controller-publication-withdrawal";

const publishedAt = new Date("2026-07-22T09:00:00.000Z");
const withdrawnAt = new Date("2026-07-22T10:00:00.000Z");

function component(
  overrides: Partial<ComponentPublicationWithdrawalPublicComponent> = {},
): ComponentPublicationWithdrawalPublicComponent {
  return {
    id: "component-flight-controller-1",
    categorySlug: "flight-controller",
    catalogStatus: "active",
    withdrawnAt: null,
    ...overrides,
  };
}

function publication(
  overrides: Partial<ProviderProductPublication> = {},
): ProviderProductPublication {
  return {
    id: "publication-flight-controller-1",
    providerProductId: "provider-product-flight-controller-1",
    publicComponentId: "component-flight-controller-1",
    publicationStatus: "published",
    createdAt: publishedAt,
    updatedAt: publishedAt,
    publishedAt,
    withdrawnAt: null,
    ...overrides,
  };
}

function publishedEvent(): ProviderProductPublicationEvent {
  return {
    id: "event-published-flight-controller-1",
    publicationId: "publication-flight-controller-1",
    providerProductId: "provider-product-flight-controller-1",
    previousStatus: "unpublished",
    nextStatus: "published",
    previousPublicComponentId: null,
    nextPublicComponentId: "component-flight-controller-1",
    note: null,
    createdAt: publishedAt,
  };
}

function createFlightControllerMemory({
  components = [component()],
  publications = [publication()],
  fail,
}: {
  components?: ComponentPublicationWithdrawalPublicComponent[];
  publications?: ProviderProductPublication[];
  fail?: "component-update" | "foundation" | "concurrent-component-update";
} = {}) {
  return createInMemoryComponentPublicationWithdrawalRepository({
    providerProducts: [
      {
        id: "provider-product-flight-controller-1",
        reviewStatus: "approved",
        reviewedCategory: "flight-controller",
      },
    ],
    components,
    publications,
    events: publications.length === 0 ? [] : [publishedEvent()],
    fail: fail ?? null,
  });
}

function withdraw(
  repository: FlightControllerPublicationWithdrawalRepository,
  input: WithdrawPublishedFlightControllerInput = {
    providerProductId: "provider-product-flight-controller-1",
    reasonCode: "test-data",
  },
) {
  return withdrawPublishedFlightController({
    repository,
    input,
    clock: { now: () => withdrawnAt },
  });
}

function rejectingRepository(
  error: unknown,
): FlightControllerPublicationWithdrawalRepository {
  return {
    async withTransaction<T>(): Promise<T> {
      throw error;
    },
  };
}

describe("flight controller publication withdrawal", () => {
  it("exposes only providerProductId and reasonCode as public input", () => {
    expectTypeOf<keyof WithdrawPublishedFlightControllerInput>().toEqualTypeOf<
      "providerProductId" | "reasonCode"
    >();
  });

  it("uses the five shared withdrawal reasons", () => {
    expect(FLIGHT_CONTROLLER_PUBLICATION_WITHDRAWAL_REASONS).toEqual([
      "incorrect-data",
      "duplicate",
      "discontinued",
      "test-data",
      "other",
    ]);
  });

  it("trims providerProductId through the common foundation", async () => {
    const memory = createFlightControllerMemory();

    await expect(
      withdraw(memory.repository, {
        providerProductId: "  provider-product-flight-controller-1  ",
        reasonCode: "duplicate",
      }),
    ).resolves.toMatchObject({
      providerProductId: "provider-product-flight-controller-1",
      reasonCode: "duplicate",
    });
  });

  it("rejects an empty providerProductId before repository operations", async () => {
    const memory = createFlightControllerMemory();

    await expect(
      withdraw(memory.repository, {
        providerProductId: "   ",
        reasonCode: "other",
      }),
    ).rejects.toEqual(
      new FlightControllerPublicationWithdrawalError(
        "invalid-input",
        "Entrée de retrait du contrôleur de vol invalide.",
      ),
    );
    expect(memory.operationLog).toEqual([]);
  });

  it("withdraws an active publication with a correlated result", async () => {
    const memory = createFlightControllerMemory();

    await expect(withdraw(memory.repository)).resolves.toEqual({
      providerProductId: "provider-product-flight-controller-1",
      publicationId: "publication-flight-controller-1",
      publicComponentId: "component-flight-controller-1",
      category: "flight-controller",
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      reasonCode: "test-data",
      changed: true,
      withdrawnAt,
    });
  });

  it("locks before mutating the component and publication", async () => {
    const memory = createFlightControllerMemory();

    await withdraw(memory.repository);

    expect(memory.operationLog).toEqual([
      "lock-provider",
      "read-publication",
      "lock-component",
      "withdraw-component",
      "withdraw-publication",
    ]);
  });

  it("persists both state changes with the supplied clock in one transaction", async () => {
    const memory = createFlightControllerMemory();
    const withTransaction = vi.spyOn(memory.repository, "withTransaction");

    await withdraw(memory.repository);

    expect(withTransaction).toHaveBeenCalledOnce();
    expect(memory.components[0]).toMatchObject({
      catalogStatus: "withdrawn",
      withdrawnAt,
    });
    expect(memory.publications[0]).toMatchObject({
      publicationStatus: "withdrawn",
      withdrawnAt,
      updatedAt: withdrawnAt,
    });
  });

  it("forces a null user note and records only the shared reason", async () => {
    const memory = createFlightControllerMemory();

    await withdraw(memory.repository, {
      providerProductId: "provider-product-flight-controller-1",
      reasonCode: "discontinued",
    });

    expect(memory.events.at(-1)?.note).toBe(
      "withdrawal-reason:discontinued",
    );
  });

  it("does not physically delete the publication, component, or events", async () => {
    const memory = createFlightControllerMemory();

    await withdraw(memory.repository);

    expect(memory.components).toHaveLength(1);
    expect(memory.publications).toHaveLength(1);
    expect(memory.events).toHaveLength(2);
  });

  it("returns changed false on a coherent repeated withdrawal without another event", async () => {
    const memory = createFlightControllerMemory();

    await withdraw(memory.repository, {
      providerProductId: "provider-product-flight-controller-1",
      reasonCode: "duplicate",
    });

    await expect(withdraw(memory.repository)).resolves.toMatchObject({
      category: "flight-controller",
      reasonCode: "duplicate",
      changed: false,
      withdrawnAt,
    });
    expect(
      memory.events.filter((event) => event.nextStatus === "withdrawn"),
    ).toHaveLength(1);
  });

  it("rejects a missing provider product", async () => {
    const memory = createInMemoryComponentPublicationWithdrawalRepository({
      providerProducts: [],
      components: [component()],
      publications: [publication()],
      events: [publishedEvent()],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "provider-product-not-found",
    });
  });

  it("rejects a missing publication", async () => {
    const memory = createFlightControllerMemory({ publications: [] });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-not-found",
    });
  });

  it("rejects an unlinked publication", async () => {
    const memory = createFlightControllerMemory({
      publications: [publication({ publicComponentId: null })],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-not-linked",
    });
  });

  it("rejects an unpublished publication", async () => {
    const memory = createFlightControllerMemory({
      publications: [
        publication({ publicationStatus: "unpublished", publishedAt: null }),
      ],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-not-published",
    });
  });

  it("rejects a missing public component", async () => {
    const memory = createFlightControllerMemory({ components: [] });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "public-component-not-found",
    });
  });

  it("rejects a public component from another category", async () => {
    const memory = createFlightControllerMemory({
      components: [component({ categorySlug: "esc" })],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "unsupported-category",
      message: "Le composant public n'est pas un contrôleur de vol.",
    });
    expect(memory.components[0]?.catalogStatus).toBe("active");
  });

  it("rejects an inactive component linked to a published publication", async () => {
    const memory = createFlightControllerMemory({
      components: [component({ catalogStatus: "withdrawn", withdrawnAt })],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "invalid-component-state",
    });
  });

  it("rejects an inconsistent published publication", async () => {
    const memory = createFlightControllerMemory({
      publications: [publication({ withdrawnAt })],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "invalid-publication-state",
    });
  });

  it("rolls back all mutations when the common publication foundation fails", async () => {
    const memory = createFlightControllerMemory({ fail: "foundation" });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-foundation-failed",
    });
    expect(memory.components[0]).toMatchObject({
      catalogStatus: "active",
      withdrawnAt: null,
    });
    expect(memory.publications[0]).toMatchObject({
      publicationStatus: "published",
      withdrawnAt: null,
    });
    expect(memory.events).toHaveLength(1);
  });

  it("sanitizes unknown repository errors", async () => {
    const unsafe = new Error(
      "postgres://user:secret@remote.example/db SELECT market_offer",
    );

    await expect(withdraw(rejectingRepository(unsafe))).rejects.toEqual(
      new FlightControllerPublicationWithdrawalError(
        "repository-error",
        "Retrait du contrôleur de vol impossible.",
      ),
    );
  });
});
