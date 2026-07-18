import { describe, expect, it } from "vitest";
import type {
  BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
} from "../provider-product-publication/provider-product-publication-types";
import {
  MotorPublicationWithdrawalError,
} from "../motor-publication-withdrawal/motor-publication-withdrawal-errors";
import {
  createInMemoryMotorPublicationWithdrawalRepository,
} from "../motor-publication-withdrawal/in-memory-motor-publication-withdrawal-repository";
import {
  withdrawPublishedMotor,
} from "../motor-publication-withdrawal/motor-publication-withdrawal";
import {
  PropellerPublicationWithdrawalError,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal-errors";
import {
  createInMemoryPropellerPublicationWithdrawalRepository,
} from "../propeller-publication-withdrawal/in-memory-propeller-publication-withdrawal-repository";
import {
  withdrawPublishedPropeller,
} from "../propeller-publication-withdrawal/propeller-publication-withdrawal";
import { ComponentPublicationWithdrawalError } from "./component-publication-withdrawal-errors";
import {
  createComponentPublicationWithdrawalEventNote,
  parseComponentPublicationWithdrawalEventReason,
} from "./component-publication-withdrawal-note";
import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REASONS,
  type ComponentPublicationWithdrawalReasonCode,
  type ComponentPublicationWithdrawalPublicComponent,
} from "./component-publication-withdrawal-types";
import {
  createInMemoryComponentPublicationWithdrawalRepository,
} from "./in-memory-component-publication-withdrawal-repository";
import {
  toSafeComponentPublicationWithdrawalRepositoryError,
} from "./component-publication-withdrawal-errors";
import { withdrawPublishedComponent } from "./component-publication-withdrawal";

const now = new Date("2026-07-18T10:00:00.000Z");

function component(
  categorySlug: BuilderComponentRouteSlug,
  overrides: Partial<ComponentPublicationWithdrawalPublicComponent> = {},
): ComponentPublicationWithdrawalPublicComponent {
  return {
    id: "component-1",
    categorySlug,
    catalogStatus: "active",
    withdrawnAt: null,
    ...overrides,
  };
}

function publication(
  overrides: Partial<ProviderProductPublication> = {},
): ProviderProductPublication {
  return {
    id: "publication-1",
    providerProductId: "provider-product-1",
    publicComponentId: "component-1",
    publicationStatus: "published",
    createdAt: now,
    updatedAt: now,
    publishedAt: now,
    withdrawnAt: null,
    ...overrides,
  };
}

function event(overrides: Partial<ProviderProductPublicationEvent> = {}) {
  return {
    id: "event-1",
    publicationId: "publication-1",
    providerProductId: "provider-product-1",
    previousStatus: "unpublished",
    nextStatus: "published",
    previousPublicComponentId: null,
    nextPublicComponentId: "component-1",
    note: null,
    createdAt: now,
    ...overrides,
  } satisfies ProviderProductPublicationEvent;
}

function withdrawalEvent(overrides: Partial<ProviderProductPublicationEvent> = {}) {
  return event({
    id: "event-2",
    previousStatus: "published",
    nextStatus: "withdrawn",
    previousPublicComponentId: "component-1",
    nextPublicComponentId: "component-1",
    note: "withdrawal-reason:test-data",
    ...overrides,
  });
}

function store(categorySlug: BuilderComponentRouteSlug = "motor") {
  return createInMemoryComponentPublicationWithdrawalRepository({
    components: [component(categorySlug)],
    publications: [publication()],
    events: [event()],
  });
}

async function withdraw({
  repository = store().repository,
  expectedCategory = "motor",
  reasonCode = "test-data",
}: {
  repository?: ReturnType<typeof store>["repository"];
  expectedCategory?: BuilderComponentRouteSlug;
  reasonCode?: ComponentPublicationWithdrawalReasonCode;
} = {}) {
  return withdrawPublishedComponent({
    repository,
    input: {
      providerProductId: "provider-product-1",
      reasonCode,
    },
    expectedCategory,
    clock: { now: () => now },
  });
}

async function expectWithdrawalError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("component publication withdrawal generic contract", () => {
  it("accepts every structured reason", async () => {
    for (const reasonCode of COMPONENT_PUBLICATION_WITHDRAWAL_REASONS) {
      await expect(withdraw({ reasonCode })).resolves.toMatchObject({
        reasonCode,
      });
    }
  });

  it("builds canonical notes", () => {
    expect(
      createComponentPublicationWithdrawalEventNote({
        reasonCode: "incorrect-data",
        note: null,
      }),
    ).toBe("withdrawal-reason:incorrect-data");
  });

  it("encodes hostile notes", () => {
    expect(
      createComponentPublicationWithdrawalEventNote({
        reasonCode: "other",
        note: " checked; withdrawal-reason:duplicate; note:fake ",
      }),
    ).toBe(
      "withdrawal-reason:other; note-uri:checked%3B%20withdrawal-reason%3Aduplicate%3B%20note%3Afake",
    );
  });

  it("parses persisted reasons", () => {
    expect(
      parseComponentPublicationWithdrawalEventReason(
        "withdrawal-reason:duplicate; note-uri:checked",
      ),
    ).toBe("duplicate");
  });

  it("differentiates input notes from persisted note errors", () => {
    expect(() =>
      createComponentPublicationWithdrawalEventNote({
        reasonCode: "other",
        note: "x".repeat(2001),
      }),
    ).toThrowError(new ComponentPublicationWithdrawalError(
      "invalid-input",
      "Note de retrait invalide.",
    ));
    expect(() =>
      parseComponentPublicationWithdrawalEventReason(
        `withdrawal-reason:other; note-uri:${encodeURIComponent("x".repeat(2001))}`,
      ),
    ).toThrowError(new ComponentPublicationWithdrawalError(
      "invalid-database-data",
      "Note de retrait invalide.",
    ));
  });

  it("wraps sensitive errors", () => {
    const error = toSafeComponentPublicationWithdrawalRepositoryError(
      new Error("postgres://user:secret@remote.example/db SQL failed"),
      "Retrait impossible.",
    );

    expect(error.code).toBe("repository-error");
    expect(error.message).toBe("Retrait impossible.");
    expect(error.message).not.toContain("secret");
  });
});

describe("component publication withdrawal matrix", () => {
  it("withdraws a published active component", async () => {
    await expect(withdraw()).resolves.toMatchObject({
      publicationStatus: "withdrawn",
      componentCatalogStatus: "withdrawn",
      changed: true,
    });
  });

  it("works with motor category", async () => {
    await expect(withdraw({ expectedCategory: "motor" })).resolves.toMatchObject({
      category: "motor",
    });
  });

  it("works with propeller category", async () => {
    await expect(
      withdraw({
        repository: store("propeller").repository,
        expectedCategory: "propeller",
      }),
    ).resolves.toMatchObject({ category: "propeller" });
  });

  it("rejects category mismatches", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: store("propeller").repository,
        expectedCategory: "motor",
      }),
      "unsupported-category",
    );
  });

  it("preserves publicComponentId", async () => {
    await expect(withdraw()).resolves.toMatchObject({
      publicComponentId: "component-1",
    });
  });

  it("creates exactly one withdrawal event", async () => {
    const memory = store();

    await withdraw({ repository: memory.repository });

    expect(memory.events.filter((entry) => entry.nextStatus === "withdrawn")).toHaveLength(1);
  });

  it("returns changed false for a consistent second withdrawal", async () => {
    await expect(
      withdraw({
        repository: createInMemoryComponentPublicationWithdrawalRepository({
          components: [component("motor", { catalogStatus: "withdrawn", withdrawnAt: now })],
          publications: [
            publication({ publicationStatus: "withdrawn", withdrawnAt: now }),
          ],
          events: [event(), withdrawalEvent()],
        }).repository,
        reasonCode: "duplicate",
      }),
    ).resolves.toMatchObject({ changed: false });
  });

  it("returns the historical reason for idempotence", async () => {
    await expect(
      withdraw({
        repository: createInMemoryComponentPublicationWithdrawalRepository({
          components: [component("motor", { catalogStatus: "withdrawn", withdrawnAt: now })],
          publications: [
            publication({ publicationStatus: "withdrawn", withdrawnAt: now }),
          ],
          events: [event(), withdrawalEvent({ note: "withdrawal-reason:incorrect-data" })],
        }).repository,
        reasonCode: "duplicate",
      }),
    ).resolves.toMatchObject({ reasonCode: "incorrect-data" });
  });

  it("rejects timestamp mismatches", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: createInMemoryComponentPublicationWithdrawalRepository({
          components: [
            component("motor", {
              catalogStatus: "withdrawn",
              withdrawnAt: new Date("2026-07-18T10:00:01.000Z"),
            }),
          ],
          publications: [
            publication({ publicationStatus: "withdrawn", withdrawnAt: now }),
          ],
          events: [event(), withdrawalEvent()],
        }).repository,
      }),
      "invalid-component-state",
    );
  });

  it("rejects multiple withdrawn events", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: createInMemoryComponentPublicationWithdrawalRepository({
          components: [component("motor", { catalogStatus: "withdrawn", withdrawnAt: now })],
          publications: [
            publication({ publicationStatus: "withdrawn", withdrawnAt: now }),
          ],
          events: [
            event(),
            withdrawalEvent(),
            withdrawalEvent({ id: "event-3", note: "withdrawal-reason:duplicate" }),
          ],
        }).repository,
      }),
      "invalid-publication-state",
    );
  });
});

describe("component publication withdrawal atomicity", () => {
  it("rolls back component state", async () => {
    const memory = createInMemoryComponentPublicationWithdrawalRepository({
      components: [component("motor")],
      publications: [publication()],
      events: [event()],
      fail: "foundation",
    });

    await expectWithdrawalError(withdraw({ repository: memory.repository }), "publication-foundation-failed");
    expect(memory.components[0]?.catalogStatus).toBe("active");
  });

  it("rolls back publication state", async () => {
    const memory = createInMemoryComponentPublicationWithdrawalRepository({
      components: [component("motor")],
      publications: [publication()],
      events: [event()],
      fail: "foundation",
    });

    await expectWithdrawalError(withdraw({ repository: memory.repository }), "publication-foundation-failed");
    expect(memory.publications[0]?.publicationStatus).toBe("published");
  });

  it("rolls back events", async () => {
    const memory = createInMemoryComponentPublicationWithdrawalRepository({
      components: [component("motor")],
      publications: [publication()],
      events: [event()],
      fail: "foundation",
    });

    await expectWithdrawalError(withdraw({ repository: memory.repository }), "publication-foundation-failed");
    expect(memory.events).toHaveLength(1);
  });

  it("rejects concurrent zero-row updates", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: createInMemoryComponentPublicationWithdrawalRepository({
          components: [component("motor")],
          publications: [publication()],
          events: [event()],
          fail: "concurrent-component-update",
        }).repository,
      }),
      "invalid-component-state",
    );
  });
});

describe("component publication withdrawal wrapper compatibility", () => {
  it("withdrawPublishedMotor delegates with motor", async () => {
    await expect(
      withdrawPublishedMotor({
        repository: createInMemoryMotorPublicationWithdrawalRepository({
          components: [component("motor")],
          publications: [publication()],
          events: [event()],
        }).repository,
        input: { providerProductId: "provider-product-1", reasonCode: "test-data" },
        clock: { now: () => now },
      }),
    ).resolves.toMatchObject({ category: "motor" });
  });

  it("withdrawPublishedPropeller delegates with propeller", async () => {
    await expect(
      withdrawPublishedPropeller({
        repository: createInMemoryPropellerPublicationWithdrawalRepository({
          components: [component("propeller")],
          publications: [publication()],
          events: [event()],
        }).repository,
        input: { providerProductId: "provider-product-1", reasonCode: "test-data" },
        clock: { now: () => now },
      }),
    ).resolves.toMatchObject({ catalogStatus: "withdrawn" });
  });

  it("preserves the motor public error type and code", async () => {
    await expect(
      withdrawPublishedMotor({
        repository: createInMemoryMotorPublicationWithdrawalRepository({
          components: [component("propeller")],
          publications: [publication()],
          events: [event()],
        }).repository,
        input: { providerProductId: "provider-product-1", reasonCode: "test-data" },
      }),
    ).rejects.toBeInstanceOf(MotorPublicationWithdrawalError);
    await expect(
      withdrawPublishedMotor({
        repository: createInMemoryMotorPublicationWithdrawalRepository({
          components: [component("propeller")],
          publications: [publication()],
          events: [event()],
        }).repository,
        input: { providerProductId: "provider-product-1", reasonCode: "test-data" },
      }),
    ).rejects.toMatchObject({ code: "unsupported-category" });
  });

  it("preserves the propeller public error type and code", async () => {
    await expect(
      withdrawPublishedPropeller({
        repository: createInMemoryPropellerPublicationWithdrawalRepository({
          components: [component("motor")],
          publications: [publication()],
          events: [event()],
        }).repository,
        input: { providerProductId: "provider-product-1", reasonCode: "test-data" },
      }),
    ).rejects.toBeInstanceOf(PropellerPublicationWithdrawalError);
    await expect(
      withdrawPublishedPropeller({
        repository: createInMemoryPropellerPublicationWithdrawalRepository({
          components: [component("motor")],
          publications: [publication()],
          events: [event()],
        }).repository,
        input: { providerProductId: "provider-product-1", reasonCode: "test-data" },
      }),
    ).rejects.toMatchObject({ code: "public-component-not-propeller" });
  });
});
