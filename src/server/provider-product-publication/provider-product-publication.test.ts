import { describe, expect, it } from "vitest";
import {
  changeProviderProductPublication,
  getProviderProductPublicationByProviderProductId,
  normalizeProviderProductPublicationNote,
} from "./provider-product-publication";
import {
  createInMemoryProviderProductPublicationRepository,
} from "./in-memory-provider-product-publication-repository";
import {
  PROVIDER_PRODUCT_PUBLICATION_STATUSES,
  type ProviderProductPublication,
  type ProviderProductPublicationProviderProduct,
  type ProviderProductPublicationPublicComponent,
} from "./provider-product-publication-types";
import {
  isProviderProductPublicationSmokeEnabled,
  PROVIDER_PRODUCT_PUBLICATION_SMOKE_USES_REMOTE_DB,
} from "./provider-product-publication-smoke";

const now = new Date("2026-07-15T12:00:00.000Z");
const later = new Date("2026-07-15T13:00:00.000Z");

function clock(date: Date) {
  return { now: () => date };
}

function providerProduct(
  overrides: Partial<ProviderProductPublicationProviderProduct> = {},
): ProviderProductPublicationProviderProduct {
  return {
    id: "provider-product-1",
    reviewStatus: "approved",
    reviewedCategory: "motor",
    ...overrides,
  };
}

function publicComponent(
  overrides: Partial<ProviderProductPublicationPublicComponent> = {},
): ProviderProductPublicationPublicComponent {
  return {
    id: "component-motor-1",
    categorySlug: "motor",
    ...overrides,
  };
}

function publication(
  overrides: Partial<ProviderProductPublication> = {},
): ProviderProductPublication {
  return {
    id: "publication-1",
    providerProductId: "provider-product-1",
    publicComponentId: "component-motor-1",
    publicationStatus: "published",
    createdAt: now,
    updatedAt: now,
    publishedAt: now,
    withdrawnAt: null,
    ...overrides,
  };
}

function repositoryFixture({
  products = [providerProduct()],
  components = [publicComponent()],
  publications = [],
}: {
  products?: ProviderProductPublicationProviderProduct[];
  components?: ProviderProductPublicationPublicComponent[];
  publications?: ProviderProductPublication[];
} = {}) {
  return createInMemoryProviderProductPublicationRepository({
    providerProducts: products,
    publicComponents: components,
    publications,
  });
}

async function change({
  repository,
  providerProductId = "provider-product-1",
  nextStatus = "unpublished",
  publicComponentId,
  note,
  at = now,
}: {
  repository: ReturnType<
    typeof createInMemoryProviderProductPublicationRepository
  >["repository"];
  providerProductId?: string;
  nextStatus?: Parameters<typeof changeProviderProductPublication>[0]["nextStatus"];
  publicComponentId?: string | null;
  note?: string | null;
  at?: Date;
}) {
  return changeProviderProductPublication({
    repository,
    providerProductId,
    nextStatus,
    publicComponentId,
    note,
    clock: clock(at),
  });
}

describe("provider product publication validation", () => {
  it("accepts unpublished status", () => {
    expect(PROVIDER_PRODUCT_PUBLICATION_STATUSES).toContain("unpublished");
  });

  it("accepts published status", () => {
    expect(PROVIDER_PRODUCT_PUBLICATION_STATUSES).toContain("published");
  });

  it("accepts withdrawn status", () => {
    expect(PROVIDER_PRODUCT_PUBLICATION_STATUSES).toContain("withdrawn");
  });

  it("rejects invalid status", async () => {
    const { repository } = repositoryFixture();

    await expect(
      changeProviderProductPublication({
        repository,
        providerProductId: "provider-product-1",
        nextStatus: "draft" as never,
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("rejects empty providerProductId", async () => {
    const { repository } = repositoryFixture();

    await expect(
      change({ repository, providerProductId: " " }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("trims notes", async () => {
    const { repository } = repositoryFixture();
    const result = await change({ repository, note: "  ready  " });
    const history = await repository.getPublicationHistory({
      publicationId: result.publicationId,
    });

    expect(history[0]?.note).toBe("ready");
  });

  it("normalizes empty notes to null", () => {
    expect(normalizeProviderProductPublicationNote("   ")).toBeNull();
  });

  it("rejects notes longer than 2000 characters", () => {
    expect(() =>
      normalizeProviderProductPublicationNote("x".repeat(2001)),
    ).toThrowError();
  });
});

describe("provider product publication unpublished state", () => {
  it("creates unpublished without component", async () => {
    const store = repositoryFixture();
    const result = await change({ repository: store.repository });

    expect(result.currentStatus).toBe("unpublished");
    expect(result.currentPublicComponentId).toBeNull();
    expect(store.publications).toHaveLength(1);
  });

  it("creates unpublished with prepared component", async () => {
    const store = repositoryFixture();
    const result = await change({
      repository: store.repository,
      publicComponentId: "component-motor-1",
    });

    expect(result.currentPublicComponentId).toBe("component-motor-1");
  });

  it("allows non-approved products to remain unpublished", async () => {
    const store = repositoryFixture({
      products: [providerProduct({ reviewStatus: "pending" })],
    });
    const result = await change({ repository: store.repository });

    expect(result.currentStatus).toBe("unpublished");
  });

  it("keeps one current publication per provider product", async () => {
    const store = repositoryFixture();
    const first = await change({ repository: store.repository });
    const second = await change({
      repository: store.repository,
      nextStatus: "published",
      publicComponentId: "component-motor-1",
      at: later,
    });

    expect(second.publicationId).toBe(first.publicationId);
    expect(store.publications).toHaveLength(1);
  });

  it("is idempotent for the same state and link", async () => {
    const store = repositoryFixture();

    await change({ repository: store.repository });
    const result = await change({ repository: store.repository, at: later });

    expect(result.changed).toBe(false);
    expect(result.eventId).toBeNull();
  });

  it("creates an initial event", async () => {
    const store = repositoryFixture();
    const result = await change({ repository: store.repository });

    expect(result.eventId).not.toBeNull();
    expect(store.events[0]).toMatchObject({
      previousStatus: null,
      nextStatus: "unpublished",
    });
  });
});

describe("provider product publication published state", () => {
  it("publishes approved products with compatible category and component", async () => {
    const { repository } = repositoryFixture();
    const result = await change({
      repository,
      nextStatus: "published",
      publicComponentId: "component-motor-1",
    });

    expect(result.currentStatus).toBe("published");
  });

  it("rejects pending products", async () => {
    const { repository } = repositoryFixture({
      products: [providerProduct({ reviewStatus: "pending" })],
    });

    await expect(
      change({
        repository,
        nextStatus: "published",
        publicComponentId: "component-motor-1",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("rejects rejected products", async () => {
    const { repository } = repositoryFixture({
      products: [providerProduct({ reviewStatus: "rejected" })],
    });

    await expect(
      change({
        repository,
        nextStatus: "published",
        publicComponentId: "component-motor-1",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("rejects products without reviewed category", async () => {
    const { repository } = repositoryFixture({
      products: [providerProduct({ reviewedCategory: null })],
    });

    await expect(
      change({
        repository,
        nextStatus: "published",
        publicComponentId: "component-motor-1",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("rejects published without component", async () => {
    const { repository } = repositoryFixture();

    await expect(
      change({ repository, nextStatus: "published" }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("rejects unknown public component", async () => {
    const { repository } = repositoryFixture();

    await expect(
      change({
        repository,
        nextStatus: "published",
        publicComponentId: "missing-component",
      }),
    ).rejects.toMatchObject({ code: "not-found" });
  });

  it("rejects incompatible public component category", async () => {
    const { repository } = repositoryFixture({
      components: [publicComponent({ id: "component-frame-1", categorySlug: "frame" })],
    });

    await expect(
      change({
        repository,
        nextStatus: "published",
        publicComponentId: "component-frame-1",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("sets publishedAt", async () => {
    const store = repositoryFixture();
    const result = await change({
      repository: store.repository,
      nextStatus: "published",
      publicComponentId: "component-motor-1",
    });

    expect(store.publications.find((item) => item.id === result.publicationId)?.publishedAt).toEqual(now);
  });

  it("keeps withdrawnAt null when published", async () => {
    const store = repositoryFixture();
    const result = await change({
      repository: store.repository,
      nextStatus: "published",
      publicComponentId: "component-motor-1",
    });

    expect(store.publications.find((item) => item.id === result.publicationId)?.withdrawnAt).toBeNull();
  });

  it("creates a published event", async () => {
    const store = repositoryFixture();
    const result = await change({
      repository: store.repository,
      nextStatus: "published",
      publicComponentId: "component-motor-1",
    });

    expect(store.events.find((event) => event.id === result.eventId)).toMatchObject({
      previousStatus: null,
      nextStatus: "published",
      nextPublicComponentId: "component-motor-1",
    });
  });
});

describe("provider product publication withdrawn state", () => {
  it("withdraws a published product", async () => {
    const store = repositoryFixture({ publications: [publication()] });
    const result = await change({
      repository: store.repository,
      nextStatus: "withdrawn",
    });

    expect(result.currentStatus).toBe("withdrawn");
  });

  it("preserves the component link when withdrawn", async () => {
    const store = repositoryFixture({ publications: [publication()] });
    const result = await change({
      repository: store.repository,
      nextStatus: "withdrawn",
    });

    expect(result.currentPublicComponentId).toBe("component-motor-1");
  });

  it("sets withdrawnAt", async () => {
    const store = repositoryFixture({ publications: [publication()] });
    await change({ repository: store.repository, nextStatus: "withdrawn" });

    expect(store.publications[0]?.withdrawnAt).toEqual(now);
  });

  it("does not change review status", async () => {
    const store = repositoryFixture({ publications: [publication()] });
    await change({ repository: store.repository, nextStatus: "withdrawn" });

    expect(store.providerProducts[0]?.reviewStatus).toBe("approved");
  });

  it("creates a withdrawn event", async () => {
    const store = repositoryFixture({ publications: [publication()] });
    const result = await change({
      repository: store.repository,
      nextStatus: "withdrawn",
    });

    expect(store.events.find((event) => event.id === result.eventId)).toMatchObject({
      previousStatus: "published",
      nextStatus: "withdrawn",
      previousPublicComponentId: "component-motor-1",
      nextPublicComponentId: "component-motor-1",
    });
  });

  it("is idempotent for the same withdrawn state", async () => {
    const store = repositoryFixture({
      publications: [publication({ publicationStatus: "withdrawn", withdrawnAt: now })],
    });
    const result = await change({
      repository: store.repository,
      nextStatus: "withdrawn",
      at: later,
    });

    expect(result.changed).toBe(false);
    expect(result.eventId).toBeNull();
  });
});

describe("provider product publication link changes", () => {
  it("preserves an existing component link", async () => {
    const store = repositoryFixture({
      publications: [publication({ publicationStatus: "unpublished", publishedAt: null })],
    });
    const result = await change({ repository: store.repository });

    expect(result.currentPublicComponentId).toBe("component-motor-1");
  });

  it("replaces a component link", async () => {
    const store = repositoryFixture({
      components: [
        publicComponent({ id: "component-motor-1" }),
        publicComponent({ id: "component-motor-2" }),
      ],
      publications: [publication({ publicationStatus: "unpublished", publishedAt: null })],
    });
    const result = await change({
      repository: store.repository,
      publicComponentId: "component-motor-2",
    });

    expect(result.currentPublicComponentId).toBe("component-motor-2");
  });

  it("clears a component link while unpublished", async () => {
    const store = repositoryFixture({
      publications: [publication({ publicationStatus: "unpublished", publishedAt: null })],
    });
    const result = await change({
      repository: store.repository,
      publicComponentId: null,
    });

    expect(result.currentPublicComponentId).toBeNull();
  });

  it("rejects clearing a link when the resulting state is published", async () => {
    const store = repositoryFixture({ publications: [publication()] });

    await expect(
      change({
        repository: store.repository,
        nextStatus: "published",
        publicComponentId: null,
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("treats published component A to component B as a real change", async () => {
    const store = repositoryFixture({
      components: [
        publicComponent({ id: "component-motor-1" }),
        publicComponent({ id: "component-motor-2" }),
      ],
      publications: [publication()],
    });
    const result = await change({
      repository: store.repository,
      nextStatus: "published",
      publicComponentId: "component-motor-2",
    });

    expect(result.changed).toBe(true);
    expect(result.currentPublicComponentId).toBe("component-motor-2");
  });

  it("keeps previous and next component ids in history", async () => {
    const store = repositoryFixture({
      components: [
        publicComponent({ id: "component-motor-1" }),
        publicComponent({ id: "component-motor-2" }),
      ],
      publications: [publication()],
    });
    const result = await change({
      repository: store.repository,
      nextStatus: "published",
      publicComponentId: "component-motor-2",
    });
    const history = await store.repository.getPublicationHistory({
      publicationId: result.publicationId,
    });

    expect(history[0]).toMatchObject({
      previousPublicComponentId: "component-motor-1",
      nextPublicComponentId: "component-motor-2",
    });
  });
});

describe("provider product publication safety", () => {
  it("keeps the smoke disabled without flag", () => {
    expect(isProviderProductPublicationSmokeEnabled({})).toBe(false);
  });

  it("declares no remote capability", () => {
    expect(PROVIDER_PRODUCT_PUBLICATION_SMOKE_USES_REMOTE_DB).toBe(false);
  });

  it("does not expose raw payloads in publication projections", async () => {
    const { repository } = repositoryFixture();
    await change({ repository });
    const publicationResult = await getProviderProductPublicationByProviderProductId({
      repository,
      providerProductId: "provider-product-1",
    });

    expect(Object.keys(publicationResult ?? {})).not.toContain("rawPayload");
  });

  it("does not modify market offers or public components", async () => {
    const store = repositoryFixture();
    await change({
      repository: store.repository,
      nextStatus: "published",
      publicComponentId: "component-motor-1",
    });

    expect(store.publicComponents).toEqual([publicComponent()]);
  });
});
