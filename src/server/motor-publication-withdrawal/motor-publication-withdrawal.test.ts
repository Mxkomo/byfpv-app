import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
} from "../provider-product-publication/provider-product-publication-types";
import { MotorPublicationWithdrawalError } from "./motor-publication-withdrawal-errors";
import { createInMemoryMotorPublicationWithdrawalRepository } from "./in-memory-motor-publication-withdrawal-repository";
import {
  parseMotorPublicationWithdrawalEventReason,
} from "./motor-publication-withdrawal-note";
import {
  MOTOR_PUBLICATION_WITHDRAWAL_REASONS,
  type MotorPublicationWithdrawalPublicComponent,
  type MotorPublicationWithdrawalReasonCode,
} from "./motor-publication-withdrawal-types";
import { withdrawPublishedMotor } from "./motor-publication-withdrawal";
import {
  assertMotorWithdrawalUpdatedComponentRow,
  toMotorWithdrawalComponentFromPostgresRow,
  toMotorWithdrawalPublicationFromPostgresRow,
} from "./postgres-motor-publication-withdrawal-mappers";
import {
  toSafeMotorPublicationWithdrawalRepositoryError,
} from "./motor-publication-withdrawal-errors";

const now = new Date("2026-07-18T10:00:00.000Z");

function component(
  overrides: Partial<MotorPublicationWithdrawalPublicComponent> = {},
): MotorPublicationWithdrawalPublicComponent {
  return {
    id: "component-1",
    categorySlug: "motor",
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

function store(
  options: Parameters<typeof createInMemoryMotorPublicationWithdrawalRepository>[0] = {},
) {
  return createInMemoryMotorPublicationWithdrawalRepository({
    components: [component()],
    publications: [publication()],
    events: [event()],
    ...options,
  });
}

async function withdraw({
  repository = store().repository,
  reasonCode = "incorrect-data",
  note,
  providerProductId = "provider-product-1",
}: {
  repository?: ReturnType<
    typeof createInMemoryMotorPublicationWithdrawalRepository
  >["repository"];
  reasonCode?: MotorPublicationWithdrawalReasonCode;
  note?: string | null;
  providerProductId?: string;
} = {}) {
  return withdrawPublishedMotor({
    repository,
    input: { providerProductId, reasonCode, note },
    clock: { now: () => now },
  });
}

async function expectWithdrawalError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("motor publication withdrawal input and safe errors", () => {
  it("accepts every structured withdrawal reason", async () => {
    for (const reasonCode of MOTOR_PUBLICATION_WITHDRAWAL_REASONS) {
      await expect(withdraw({ reasonCode })).resolves.toMatchObject({
        reasonCode,
        publicationStatus: "withdrawn",
      });
    }
  });

  it("rejects unknown withdrawal reasons", async () => {
    await expectWithdrawalError(
      withdrawPublishedMotor({
        repository: store().repository,
        input: {
          providerProductId: "provider-product-1",
          reasonCode: "bad-reason" as MotorPublicationWithdrawalReasonCode,
        },
      }),
      "invalid-input",
    );
  });

  it("rejects blank provider product ids", async () => {
    await expectWithdrawalError(
      withdraw({ providerProductId: "   " }),
      "invalid-input",
    );
  });

  it("normalizes optional notes into a non-ambiguous structured event note", async () => {
    const memory = store();
    const hostileNote = "checked; withdrawal-reason:duplicate; note:fake";

    await withdraw({
      repository: memory.repository,
      reasonCode: "other",
      note: `  ${hostileNote}  `,
    });

    const eventNote = memory.events[1]?.note ?? null;

    expect(eventNote).toBe(
      "withdrawal-reason:other; note-uri:checked%3B%20withdrawal-reason%3Aduplicate%3B%20note%3Afake",
    );
    expect(eventNote).not.toContain("; note:");
    expect(parseMotorPublicationWithdrawalEventReason(eventNote)).toBe("other");
    expect(() =>
      parseMotorPublicationWithdrawalEventReason(
        `withdrawal-reason:other; note-uri:${encodeURIComponent(
          "x".repeat(2001),
        )}`,
      ),
    ).toThrowError(
      new MotorPublicationWithdrawalError(
        "invalid-database-data",
        "Note de retrait moteur invalide.",
      ),
    );
  });

  it("preserves known motor withdrawal errors", () => {
    const error = new MotorPublicationWithdrawalError(
      "invalid-component-state",
      "Component state invalid.",
    );

    expect(toSafeMotorPublicationWithdrawalRepositoryError(error, "safe")).toBe(
      error,
    );
  });

  it("wraps sensitive repository errors without leaking details", () => {
    const error = toSafeMotorPublicationWithdrawalRepositoryError(
      new Error("postgres://user:secret@remote.example/db SQL failed"),
      "Retrait moteur impossible.",
    );

    expect(error).toBeInstanceOf(MotorPublicationWithdrawalError);
    expect(error.code).toBe("repository-error");
    expect(error.message).toBe("Retrait moteur impossible.");
    expect(error.message).not.toContain("postgres://");
    expect(error.message).not.toContain("SQL");
  });
});

describe("motor publication withdrawal transactional memory service", () => {
  it("withdraws a published active motor", async () => {
    await expect(withdraw()).resolves.toMatchObject({
      category: "motor",
      publicationStatus: "withdrawn",
    });
  });

  it("marks the public component withdrawn", async () => {
    const memory = store();

    await withdraw({ repository: memory.repository });

    expect(memory.components[0]?.catalogStatus).toBe("withdrawn");
  });

  it("sets withdrawnAt from the clock", async () => {
    const memory = store();

    await withdraw({ repository: memory.repository });

    expect(memory.components[0]?.withdrawnAt).toEqual(now);
  });

  it("marks the publication withdrawn", async () => {
    const memory = store();

    await withdraw({ repository: memory.repository });

    expect(memory.publications[0]?.publicationStatus).toBe("withdrawn");
  });

  it("preserves publicComponentId", async () => {
    const memory = store();

    await withdraw({ repository: memory.repository });

    expect(memory.publications[0]?.publicComponentId).toBe("component-1");
  });

  it("creates one withdrawal audit event", async () => {
    const memory = store();

    await withdraw({ repository: memory.repository });

    expect(memory.events).toHaveLength(2);
    expect(memory.events[1]?.nextStatus).toBe("withdrawn");
  });

  it("records withdrawal-reason code in the event note", async () => {
    const memory = store();

    await withdraw({ repository: memory.repository, reasonCode: "test-data" });

    expect(memory.events[1]?.note).toBe("withdrawal-reason:test-data");
  });

  it("returns changed true for the first withdrawal", async () => {
    await expect(withdraw()).resolves.toMatchObject({ changed: true });
  });

  it("returns changed false for an already withdrawn consistent state", async () => {
    await expect(
      withdraw({
        repository: store({
          components: [component({ catalogStatus: "withdrawn", withdrawnAt: now })],
          publications: [
            publication({ publicationStatus: "withdrawn", withdrawnAt: now }),
          ],
          events: [event(), withdrawalEvent()],
        }).repository,
        reasonCode: "duplicate",
      }),
    ).resolves.toMatchObject({ changed: false, reasonCode: "test-data" });
  });

  it("does not create a second event for an idempotent withdrawal", async () => {
    const memory = store();

    await withdraw({ repository: memory.repository, reasonCode: "test-data" });
    const second = await withdraw({
      repository: memory.repository,
      reasonCode: "duplicate",
    });

    expect(second).toMatchObject({ changed: false, reasonCode: "test-data" });
    expect(memory.events).toHaveLength(2);

    const ambiguous = store({
      components: [component({ catalogStatus: "withdrawn", withdrawnAt: now })],
      publications: [
        publication({ publicationStatus: "withdrawn", withdrawnAt: now }),
      ],
      events: [
        event(),
        withdrawalEvent({ note: "withdrawal-reason:test-data" }),
        withdrawalEvent({
          id: "event-3",
          note: "withdrawal-reason:duplicate",
          createdAt: new Date("2026-07-18T10:00:01.000Z"),
        }),
      ],
    });
    const beforeEvents = ambiguous.events;

    await expectWithdrawalError(
      withdraw({ repository: ambiguous.repository, reasonCode: "other" }),
      "invalid-publication-state",
    );
    expect(ambiguous.events).toEqual(beforeEvents);
    expect(ambiguous.publications[0]?.publicationStatus).toBe("withdrawn");
    expect(ambiguous.components[0]?.catalogStatus).toBe("withdrawn");
  });

  it("does not depend on reviewStatus", async () => {
    await expect(
      withdraw({
        repository: store({
          providerProducts: [
            {
              id: "provider-product-1",
              reviewStatus: "rejected",
              reviewedCategory: "frame",
            },
          ],
        }).repository,
      }),
    ).resolves.toMatchObject({ publicationStatus: "withdrawn" });
  });

  it("does not depend on reviewedCategory", async () => {
    await expect(
      withdraw({
        repository: store({
          providerProducts: [
            {
              id: "provider-product-1",
              reviewStatus: "approved",
              reviewedCategory: null,
            },
          ],
        }).repository,
      }),
    ).resolves.toMatchObject({ publicationStatus: "withdrawn" });
  });

  it("rejects missing provider products", async () => {
    await expectWithdrawalError(
      withdraw({ repository: store({ providerProducts: [] }).repository }),
      "provider-product-not-found",
    );
  });

  it("rejects missing publications", async () => {
    await expectWithdrawalError(
      withdraw({ repository: store({ publications: [] }).repository }),
      "publication-not-found",
    );
  });

  it("rejects unpublished publications", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: store({
          publications: [publication({ publicationStatus: "unpublished" })],
        }).repository,
      }),
      "publication-not-published",
    );
  });

  it("rejects publications without public component links", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: store({
          publications: [publication({ publicComponentId: null })],
        }).repository,
      }),
      "publication-not-linked",
    );
  });

  it("rejects missing public components", async () => {
    await expectWithdrawalError(
      withdraw({ repository: store({ components: [] }).repository }),
      "public-component-not-found",
    );
  });

  it("rejects non-motor public components", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: store({
          components: [component({ categorySlug: "propeller" })],
        }).repository,
      }),
      "unsupported-category",
    );
  });

  it("rejects published publications whose component is already withdrawn", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: store({
          components: [component({ catalogStatus: "withdrawn", withdrawnAt: now })],
        }).repository,
      }),
      "invalid-component-state",
    );
  });

  it("rejects withdrawn publications whose component is still active or timestamp-mismatched", async () => {
    await expectWithdrawalError(
      withdraw({
        repository: store({
          publications: [
            publication({ publicationStatus: "withdrawn", withdrawnAt: now }),
          ],
          events: [event(), withdrawalEvent()],
        }).repository,
      }),
      "invalid-component-state",
    );
    await expectWithdrawalError(
      withdraw({
        repository: store({
          components: [
            component({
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
});

describe("motor publication withdrawal atomicity and concurrency", () => {
  it("rolls back when component update fails", async () => {
    const memory = store({ fail: "component-update" });

    await expectWithdrawalError(withdraw({ repository: memory.repository }), "repository-error");

    expect(memory.components[0]?.catalogStatus).toBe("active");
  });

  it("rolls back when the publication foundation fails", async () => {
    const memory = store({ fail: "foundation" });

    await expectWithdrawalError(
      withdraw({ repository: memory.repository }),
      "publication-foundation-failed",
    );
  });

  it("rolls back component state after a foundation failure", async () => {
    const memory = store({ fail: "foundation" });

    await expect(withdraw({ repository: memory.repository })).rejects.toBeInstanceOf(
      MotorPublicationWithdrawalError,
    );

    expect(memory.components[0]?.catalogStatus).toBe("active");
  });

  it("rolls back publication state after a foundation failure", async () => {
    const memory = store({ fail: "foundation" });

    await expect(withdraw({ repository: memory.repository })).rejects.toBeInstanceOf(
      MotorPublicationWithdrawalError,
    );

    expect(memory.publications[0]?.publicationStatus).toBe("published");
  });

  it("rolls back created withdrawal events after a foundation failure", async () => {
    const memory = store({ fail: "foundation" });

    await expect(withdraw({ repository: memory.repository })).rejects.toBeInstanceOf(
      MotorPublicationWithdrawalError,
    );

    expect(memory.events).toHaveLength(1);
  });

  it("rejects concurrent component updates affecting zero rows", async () => {
    await expectWithdrawalError(
      withdraw({ repository: store({ fail: "concurrent-component-update" }).repository }),
      "invalid-component-state",
    );
  });
});

describe("motor publication withdrawal postgres mappers and repository contract", () => {
  afterEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.doUnmock("server-only");
    vi.doUnmock("../provider-product-publication/provider-product-publication");
    vi.doUnmock(
      "../provider-product-publication/postgres-provider-product-publication-repository",
    );
  });

  it("maps a valid publication row", () => {
    expect(
      toMotorWithdrawalPublicationFromPostgresRow({
        id: "publication-1",
        provider_product_id: "provider-product-1",
        public_component_id: "component-1",
        publication_status: "published",
        created_at: now,
        updated_at: now,
        published_at: now,
        withdrawn_at: null,
      }),
    ).toMatchObject({ publicationStatus: "published" });
  });

  it("rejects unknown publication statuses", () => {
    expect(() =>
      toMotorWithdrawalPublicationFromPostgresRow({
        id: "publication-1",
        provider_product_id: "provider-product-1",
        public_component_id: "component-1",
        publication_status: "archived",
        created_at: now,
        updated_at: now,
        published_at: now,
        withdrawn_at: null,
      }),
    ).toThrowError(new MotorPublicationWithdrawalError(
      "invalid-database-data",
      "Données PostgreSQL de publication moteur incohérentes.",
    ));
  });

  it("maps an active motor component row", () => {
    expect(
      toMotorWithdrawalComponentFromPostgresRow({
        id: "component-1",
        category_slug: "motor",
        catalog_status: "active",
        withdrawn_at: null,
      }),
    ).toEqual(component());
  });

  it("rejects unknown catalog statuses", () => {
    expect(() =>
      toMotorWithdrawalComponentFromPostgresRow({
        id: "component-1",
        category_slug: "motor",
        catalog_status: "deleted",
        withdrawn_at: null,
      }),
    ).toThrowError(new MotorPublicationWithdrawalError(
      "invalid-database-data",
      "Données PostgreSQL du composant moteur incohérentes.",
    ));
  });

  it("rejects withdrawn components without withdrawn_at", () => {
    expect(() =>
      toMotorWithdrawalComponentFromPostgresRow({
        id: "component-1",
        category_slug: "motor",
        catalog_status: "withdrawn",
        withdrawn_at: null,
      }),
    ).toThrowError(new MotorPublicationWithdrawalError(
      "invalid-database-data",
      "État PostgreSQL du composant moteur incohérent.",
    ));
  });

  it("recognizes update statements that affected zero rows", () => {
    expect(() => assertMotorWithdrawalUpdatedComponentRow(undefined)).toThrowError(
      new MotorPublicationWithdrawalError(
        "invalid-component-state",
        "Retrait concurrent du composant public.",
      ),
    );
  });

  it("wraps sensitive PostgreSQL and transaction begin errors safely", async () => {
    const error = toSafeMotorPublicationWithdrawalRepositoryError(
      new Error("postgres://user:secret@remote.example/db SQL update failed"),
      "Lecture PostgreSQL impossible.",
    );

    expect(error.code).toBe("repository-error");
    expect(error.message).toBe("Lecture PostgreSQL impossible.");
    expect(error.message).not.toContain("secret");
    expect(error.message).not.toContain("remote.example");

    vi.doMock("server-only", () => ({}));

    const {
      createPostgresMotorPublicationWithdrawalRepository,
    } = await import("./postgres-motor-publication-withdrawal-repository");
    const repository = createPostgresMotorPublicationWithdrawalRepository({
      config: { databaseUrl: "postgres://ignored-local-test/db" },
      sql: {
        begin: vi.fn(async () => {
          throw new Error(
            "postgres://user:secret@remote.example/db SQL BEGIN failed",
          );
        }),
      } as never,
    });

    await expect(repository.withTransaction(async () => null)).rejects.toMatchObject({
      code: "repository-error",
      message: "Transaction de retrait moteur impossible.",
    });
    await expect(repository.withTransaction(async () => null)).rejects.not.toThrow(
      /postgres:\/\/|secret|SQL|remote\.example/,
    );
  });

  it("passes the same transaction-bound publication repository to the foundation", async () => {
    const transaction = Symbol("transaction");
    const publicationRepository = { kind: "publication-repository" };
    const createPublicationRepository = vi.fn(() => publicationRepository);
    const changePublication = vi.fn(async () => ({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      previousStatus: "published",
      currentStatus: "withdrawn",
      previousPublicComponentId: "component-1",
      currentPublicComponentId: "component-1",
      changed: true,
      eventId: "event-2",
    }));

    vi.doMock("server-only", () => ({}));
    vi.doMock("../provider-product-publication/provider-product-publication", () => ({
      changeProviderProductPublication: changePublication,
    }));
    vi.doMock(
      "../provider-product-publication/postgres-provider-product-publication-repository",
      () => ({
        createPostgresProviderProductPublicationTransactionRepository:
          createPublicationRepository,
      }),
    );

    const {
      createPostgresMotorPublicationWithdrawalTransactionRepository,
    } = await import("./postgres-motor-publication-withdrawal-repository");
    const repository =
      createPostgresMotorPublicationWithdrawalTransactionRepository({
        transaction: transaction as never,
      });

    await repository.withTransaction((context) =>
      context.withdrawProviderProductPublication({
        providerProductId: "provider-product-1",
        withdrawnAt: now,
        note: "withdrawal-reason:test-data",
      }),
    );

    expect(createPublicationRepository).toHaveBeenCalledWith({ transaction });
    expect(changePublication).toHaveBeenCalledWith({
      repository: publicationRepository,
      providerProductId: "provider-product-1",
      nextStatus: "withdrawn",
      note: "withdrawal-reason:test-data",
      clock: expect.any(Object),
    });
  });
});
