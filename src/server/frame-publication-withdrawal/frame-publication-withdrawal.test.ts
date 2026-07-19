import { describe, expect, it } from "vitest";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
} from "../provider-product-publication/provider-product-publication-types";
import {
  ComponentPublicationWithdrawalError,
  createComponentPublicationWithdrawalEventNote,
  createInMemoryComponentPublicationWithdrawalRepository,
  type ComponentPublicationWithdrawalPublicComponent,
} from "../component-publication-withdrawal";
import { MotorPublicationWithdrawalError } from "../motor-publication-withdrawal/motor-publication-withdrawal-errors";
import {
  FramePublicationWithdrawalError,
} from "./frame-publication-withdrawal-errors";
import { withdrawPublishedFrame } from "./frame-publication-withdrawal";
import type {
  FramePublicationWithdrawalRepository,
} from "./frame-publication-withdrawal-types";

const publishedAt = new Date("2026-07-19T09:00:00.000Z");
const withdrawnAt = new Date("2026-07-19T10:00:00.000Z");

function component(
  overrides: Partial<ComponentPublicationWithdrawalPublicComponent> = {},
): ComponentPublicationWithdrawalPublicComponent {
  return {
    id: "component-frame-1",
    categorySlug: "frame",
    catalogStatus: "active",
    withdrawnAt: null,
    ...overrides,
  };
}

function publication(
  overrides: Partial<ProviderProductPublication> = {},
): ProviderProductPublication {
  return {
    id: "publication-frame-1",
    providerProductId: "provider-product-frame-1",
    publicComponentId: "component-frame-1",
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
    id: "event-published-frame-1",
    publicationId: "publication-frame-1",
    providerProductId: "provider-product-frame-1",
    previousStatus: "unpublished",
    nextStatus: "published",
    previousPublicComponentId: null,
    nextPublicComponentId: "component-frame-1",
    note: null,
    createdAt: publishedAt,
  };
}

function createFrameMemory({
  componentOverrides,
  publicationOverrides,
  fail,
}: {
  componentOverrides?: Partial<ComponentPublicationWithdrawalPublicComponent>;
  publicationOverrides?: Partial<ProviderProductPublication>;
  fail?: "component-update" | "foundation" | "concurrent-component-update";
} = {}) {
  return createInMemoryComponentPublicationWithdrawalRepository({
    providerProducts: [
      {
        id: "provider-product-frame-1",
        reviewStatus: "approved",
        reviewedCategory: "frame",
      },
    ],
    components: [component(componentOverrides)],
    publications: [publication(publicationOverrides)],
    events: [publishedEvent()],
    fail: fail ?? null,
  });
}

function withdraw(
  repository: FramePublicationWithdrawalRepository,
  input: {
    providerProductId?: string;
    reasonCode?: "incorrect-data" | "duplicate" | "discontinued" | "test-data" | "other";
    note?: string | null;
  } = {},
) {
  return withdrawPublishedFrame({
    repository,
    input: {
      providerProductId:
        input.providerProductId ?? "provider-product-frame-1",
      reasonCode: input.reasonCode ?? "test-data",
      note: input.note,
    },
    clock: { now: () => withdrawnAt },
  });
}

function rejectingRepository(
  error: unknown,
): FramePublicationWithdrawalRepository {
  return {
    async withTransaction<T>(): Promise<T> {
      throw error;
    },
  };
}

describe("frame publication withdrawal facade", () => {
  it("fixes expectedCategory to frame", async () => {
    const memory = createFrameMemory({
      componentOverrides: { categorySlug: "motor" },
    });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "unsupported-category",
    });
    expect(memory.components[0]?.catalogStatus).toBe("active");
  });

  it("passes the normalized providerProductId", async () => {
    const memory = createFrameMemory();

    await expect(
      withdraw(memory.repository, {
        providerProductId: "  provider-product-frame-1  ",
      }),
    ).resolves.toMatchObject({
      providerProductId: "provider-product-frame-1",
    });
  });

  it("passes the structured reason code", async () => {
    const memory = createFrameMemory();

    await expect(
      withdraw(memory.repository, { reasonCode: "discontinued" }),
    ).resolves.toMatchObject({ reasonCode: "discontinued" });
  });

  it("passes an authorized note through the canonical encoder", async () => {
    const memory = createFrameMemory();

    await withdraw(memory.repository, {
      reasonCode: "other",
      note: "confirmed by reviewer",
    });

    expect(memory.events.at(-1)?.note).toBe(
      createComponentPublicationWithdrawalEventNote({
        reasonCode: "other",
        note: "confirmed by reviewer",
      }),
    );
  });

  it("passes the explicit clock", async () => {
    const memory = createFrameMemory();

    await expect(withdraw(memory.repository)).resolves.toMatchObject({
      withdrawnAt,
    });
  });

  it("returns the stable frame result", async () => {
    const memory = createFrameMemory();

    await expect(withdraw(memory.repository)).resolves.toMatchObject({
      providerProductId: "provider-product-frame-1",
      publicationId: "publication-frame-1",
      publicComponentId: "component-frame-1",
      category: "frame",
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
    });
  });

  it("preserves changed true on the first withdrawal", async () => {
    const memory = createFrameMemory();

    await expect(withdraw(memory.repository)).resolves.toMatchObject({
      changed: true,
    });
  });

  it("preserves idempotent changed false on a coherent second withdrawal", async () => {
    const memory = createFrameMemory();

    await withdraw(memory.repository, { reasonCode: "duplicate" });

    await expect(
      withdraw(memory.repository, { reasonCode: "other" }),
    ).resolves.toMatchObject({
      changed: false,
      reasonCode: "duplicate",
    });
  });

  it("preserves the public component link", async () => {
    const memory = createFrameMemory();

    await withdraw(memory.repository);

    expect(memory.publications[0]?.publicComponentId).toBe(
      "component-frame-1",
    );
  });

  it("preserves one coherent withdrawnAt across component and publication", async () => {
    const memory = createFrameMemory();

    await withdraw(memory.repository);

    expect(memory.components[0]?.withdrawnAt).toEqual(withdrawnAt);
    expect(memory.publications[0]?.withdrawnAt).toEqual(withdrawnAt);
  });

  it("creates exactly one withdrawn event across idempotent calls", async () => {
    const memory = createFrameMemory();

    await withdraw(memory.repository);
    await withdraw(memory.repository);

    expect(
      memory.events.filter((event) => event.nextStatus === "withdrawn"),
    ).toHaveLength(1);
  });

  it("keeps the public component instead of deleting it", async () => {
    const memory = createFrameMemory();

    await withdraw(memory.repository);

    expect(memory.components).toHaveLength(1);
    expect(memory.components[0]).toMatchObject({
      id: "component-frame-1",
      catalogStatus: "withdrawn",
    });
  });

  it("preserves a genuine frame withdrawal error by identity", async () => {
    const error = new FramePublicationWithdrawalError(
      "repository-error",
      "Retrait frame impossible.",
    );

    await expect(withdraw(rejectingRepository(error))).rejects.toBe(error);
    expect(error).toBeInstanceOf(ComponentPublicationWithdrawalError);
  });

  it("sanitizes a foreign nominal withdrawal error", async () => {
    const foreignError = new MotorPublicationWithdrawalError(
      "repository-error",
      "Erreur moteur étrangère.",
    );

    await expect(
      withdraw(rejectingRepository(foreignError)),
    ).rejects.toEqual(
      new FramePublicationWithdrawalError(
        "repository-error",
        "Retrait frame impossible.",
      ),
    );
  });

  it("does not trust an error spoofed by name and code", async () => {
    const spoofed = Object.assign(new Error("postgres://secret SQL"), {
      name: "FramePublicationWithdrawalError",
      code: "repository-error",
    });

    try {
      await withdraw(rejectingRepository(spoofed));
      throw new Error("Expected frame withdrawal failure.");
    } catch (error) {
      expect(error).toBeInstanceOf(FramePublicationWithdrawalError);
      expect(error).not.toBe(spoofed);
      expect((error as Error).message).not.toMatch(/postgres:\/\/|secret|SQL/);
    }
  });

  it("rolls back repository failures without leaking sensitive data", async () => {
    const memory = createFrameMemory({ fail: "foundation" });

    await expect(withdraw(memory.repository)).rejects.toMatchObject({
      code: "publication-foundation-failed",
      message: "Retrait de publication frame impossible.",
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
});
