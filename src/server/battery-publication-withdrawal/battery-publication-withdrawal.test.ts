import { describe, expect, expectTypeOf, it, vi } from "vitest";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
} from "../provider-product-publication/provider-product-publication-types";
import {
  createInMemoryComponentPublicationWithdrawalRepository,
  type ComponentPublicationWithdrawalPublicComponent,
} from "../component-publication-withdrawal";
import {
  getComponentPublicationWithdrawalDefinition,
  type AvailableComponentPublicationWithdrawalCategory,
} from "../component-publication-withdrawal-registry";
import type {
  ComponentPublicationWithdrawalExecutionArguments,
  ProviderProductComponentWithdrawalRequest,
} from "../provider-product-component-lifecycle";
import { BatteryPublicationWithdrawalError } from "./battery-publication-withdrawal-errors";
import {
  BATTERY_PUBLICATION_WITHDRAWAL_REASONS,
  type BatteryPublicationWithdrawalRepository,
  type WithdrawPublishedBatteryInput,
} from "./battery-publication-withdrawal-types";
import { withdrawPublishedBattery } from "./battery-publication-withdrawal";

const publishedAt = new Date("2026-07-20T09:00:00.000Z");
const withdrawnAt = new Date("2026-07-20T10:00:00.000Z");

function component(
  overrides: Partial<ComponentPublicationWithdrawalPublicComponent> = {},
): ComponentPublicationWithdrawalPublicComponent {
  return {
    id: "component-battery-1",
    categorySlug: "battery",
    catalogStatus: "active",
    withdrawnAt: null,
    ...overrides,
  };
}

function publication(
  overrides: Partial<ProviderProductPublication> = {},
): ProviderProductPublication {
  return {
    id: "publication-battery-1",
    providerProductId: "provider-product-battery-1",
    publicComponentId: "component-battery-1",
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
    id: "event-published-battery-1",
    publicationId: "publication-battery-1",
    providerProductId: "provider-product-battery-1",
    previousStatus: "unpublished",
    nextStatus: "published",
    previousPublicComponentId: null,
    nextPublicComponentId: "component-battery-1",
    note: null,
    createdAt: publishedAt,
  };
}

function createBatteryMemory({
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
        id: "provider-product-battery-1",
        reviewStatus: "approved",
        reviewedCategory: "battery",
      },
    ],
    components,
    publications,
    events: publications.length === 0 ? [] : [publishedEvent()],
    fail: fail ?? null,
  });
}

function withdraw(
  repository: BatteryPublicationWithdrawalRepository,
  input: WithdrawPublishedBatteryInput = {
    providerProductId: "provider-product-battery-1",
    reasonCode: "test-data",
  },
) {
  return withdrawPublishedBattery({
    repository,
    input,
    clock: { now: () => withdrawnAt },
  });
}

function rejectingRepository(
  error: unknown,
): BatteryPublicationWithdrawalRepository {
  return {
    async withTransaction<T>(): Promise<T> {
      throw error;
    },
  };
}

describe("battery publication withdrawal", () => {
  it("exposes only providerProductId and reasonCode as public input", () => {
    expectTypeOf<keyof WithdrawPublishedBatteryInput>().toEqualTypeOf<
      "providerProductId" | "reasonCode"
    >();
    expectTypeOf<
      WithdrawPublishedBatteryInput["providerProductId"]
    >().toEqualTypeOf<string>();
  });

  it("uses the five canonical withdrawal reasons", () => {
    expect(BATTERY_PUBLICATION_WITHDRAWAL_REASONS).toEqual([
      "incorrect-data",
      "duplicate",
      "discontinued",
      "test-data",
      "other",
    ]);
  });

  it("trims providerProductId through the common foundation", async () => {
    const memory = createBatteryMemory();

    await expect(
      withdraw(memory.repository, {
        providerProductId: "  provider-product-battery-1  ",
        reasonCode: "duplicate",
      }),
    ).resolves.toMatchObject({
      providerProductId: "provider-product-battery-1",
      reasonCode: "duplicate",
    });
  });

  it("rejects an empty providerProductId", async () => {
    const memory = createBatteryMemory();

    await expect(
      withdraw(memory.repository, {
        providerProductId: "   ",
        reasonCode: "other",
      }),
    ).rejects.toEqual(
      new BatteryPublicationWithdrawalError(
        "invalid-input",
        "Entrée de retrait batterie invalide.",
      ),
    );
    expect(memory.operationLog).toEqual([]);
  });

  it("withdraws an active battery publication with a correlated result", async () => {
    const memory = createBatteryMemory();

    await expect(withdraw(memory.repository)).resolves.toEqual({
      providerProductId: "provider-product-battery-1",
      publicationId: "publication-battery-1",
      publicComponentId: "component-battery-1",
      category: "battery",
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      reasonCode: "test-data",
      changed: true,
      withdrawnAt,
    });
  });

  it("locks before updating the component and publication", async () => {
    const memory = createBatteryMemory();

    await withdraw(memory.repository);

    expect(memory.operationLog).toEqual([
      "lock-provider",
      "read-publication",
      "lock-component",
      "withdraw-component",
      "withdraw-publication",
    ]);
  });

  it("persists component and publication withdrawal in one transaction", async () => {
    const memory = createBatteryMemory();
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
    });
  });

  it("encodes only the reason and no user note", async () => {
    const memory = createBatteryMemory();

    await withdraw(memory.repository, {
      providerProductId: "provider-product-battery-1",
      reasonCode: "discontinued",
    });

    expect(memory.events.at(-1)?.note).toBe(
      "withdrawal-reason:discontinued",
    );
    expect(memory.events.at(-1)?.note).not.toContain("note-uri:");
  });

  it("does not physically delete the publication or component", async () => {
    const memory = createBatteryMemory();

    await withdraw(memory.repository);

    expect(memory.components).toHaveLength(1);
    expect(memory.publications).toHaveLength(1);
    expect(memory.publications[0]?.publicComponentId).toBe(
      "component-battery-1",
    );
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
      message: "Produit fournisseur introuvable.",
    });
  });

  it("rejects a missing publication", async () => {
    const memory = createBatteryMemory({ publications: [] });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-not-found",
      message: "Publication fournisseur introuvable.",
    });
  });

  it("rejects an unlinked publication", async () => {
    const memory = createBatteryMemory({
      publications: [publication({ publicComponentId: null })],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-not-linked",
    });
  });

  it("preserves the common changed false result for a coherent repeated withdrawal", async () => {
    const memory = createBatteryMemory();

    await withdraw(memory.repository, {
      providerProductId: "provider-product-battery-1",
      reasonCode: "duplicate",
    });

    await expect(withdraw(memory.repository)).resolves.toMatchObject({
      category: "battery",
      reasonCode: "duplicate",
      changed: false,
    });
    expect(
      memory.events.filter((event) => event.nextStatus === "withdrawn"),
    ).toHaveLength(1);
  });

  it("rejects an unpublished publication", async () => {
    const memory = createBatteryMemory({
      publications: [
        publication({
          publicationStatus: "unpublished",
          publishedAt: null,
        }),
      ],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-not-published",
    });
  });

  it("rejects a missing public component", async () => {
    const memory = createBatteryMemory({ components: [] });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "public-component-not-found",
    });
  });

  it("rejects a public component from another category", async () => {
    const memory = createBatteryMemory({
      components: [component({ categorySlug: "motor" })],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "unsupported-category",
      message: "Le composant public n'est pas une batterie.",
    });
    expect(memory.components[0]?.catalogStatus).toBe("active");
  });

  it("rejects an inactive public component for a published publication", async () => {
    const memory = createBatteryMemory({
      components: [
        component({
          catalogStatus: "withdrawn",
          withdrawnAt,
        }),
      ],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "invalid-component-state",
    });
  });

  it("rejects an inconsistent published publication state", async () => {
    const memory = createBatteryMemory({
      publications: [publication({ withdrawnAt })],
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "invalid-publication-state",
    });
  });

  it("rolls back all mutations when the publication foundation fails", async () => {
    const memory = createBatteryMemory({ fail: "foundation" });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-foundation-failed",
      message: "Retrait de publication batterie impossible.",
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

  it("sanitizes an unknown repository error", async () => {
    const error = new Error(
      "postgres://user:secret@remote.example/db SQL failed",
    );

    await expect(withdraw(rejectingRepository(error))).rejects.toEqual(
      new BatteryPublicationWithdrawalError(
        "repository-error",
        "Retrait batterie impossible.",
      ),
    );
  });

  it("exposes battery through the generic withdrawal registry and lifecycle", () => {
    type IsAssignable<From, To> = [From] extends [To] ? true : false;
    type BatteryWithdrawalRequest = {
      category: "battery";
      executionArguments:
        ComponentPublicationWithdrawalExecutionArguments<"battery">;
    };

    expect(getComponentPublicationWithdrawalDefinition("battery")).toEqual({
      status: "available",
      category: "battery",
      withdraw: withdrawPublishedBattery,
    });
    expectTypeOf<
      "battery" extends AvailableComponentPublicationWithdrawalCategory
        ? true
        : false
    >().toEqualTypeOf<true>();
    expectTypeOf<
      IsAssignable<
        BatteryWithdrawalRequest,
        ProviderProductComponentWithdrawalRequest
      >
    >().toEqualTypeOf<true>();
  });
});
