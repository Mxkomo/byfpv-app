import { describe, expect, it } from "vitest";
import { createInMemoryProviderProductReviewRepository } from "./in-memory-provider-product-review-repository";
import {
  getProviderProductReviewProduct,
  getProviderProductReviewQueue,
  normalizeProviderProductReviewNote,
  reviewProviderProduct,
} from "./provider-product-review";
import {
  ProviderProductReviewError,
  toSafeProviderProductReviewRepositoryError,
} from "./provider-product-review-errors";
import type {
  ProviderProductReviewEvent,
  ProviderProductReviewQueueItem,
  ReviewStatus,
} from "./provider-product-review-types";

const firstDate = new Date("2026-07-14T18:00:00.000Z");
const secondDate = new Date("2026-07-14T18:10:00.000Z");
const thirdDate = new Date("2026-07-14T18:20:00.000Z");

function createProduct(
  id: string,
  reviewStatus: ReviewStatus = "pending",
  updatedAt = firstDate,
  specVersion = "spec-rules-v3",
): ProviderProductReviewQueueItem & {
  specExtractions: NonNullable<ProviderProductReviewQueueItem["specExtraction"]>[];
} {
  return {
    id,
    provider: "aliexpress",
    externalProductId: `external-${id}`,
    title: `Product ${id}`,
    reviewStatus,
    reviewedCategory: reviewStatus === "approved" ? "motor" : null,
    price: { amount: "12.34", currency: "EUR" },
    marketOffer: null,
    supplierUrl: `https://example.invalid/product-${id}`,
    imageUrls: [`https://example.invalid/product-${id}.jpg`],
    classification: {
      category: "motor",
      confidence: "high",
      score: 90,
      version: "rules-v1",
    },
    specExtraction: null,
    specExtractions: [
      {
        id: `spec-${id}`,
        category: "motor",
        extractorVersion: specVersion,
        specs: { kv: { value: 1750 } },
        extractedAt: secondDate,
      },
    ],
    createdAt: firstDate,
    updatedAt,
  };
}

function createStore(products = [createProduct("1")]) {
  return createInMemoryProviderProductReviewRepository({ products });
}

async function expectReviewError(
  action: Promise<unknown>,
  code: ProviderProductReviewError["code"],
) {
  await expect(action).rejects.toMatchObject({ code });
}

describe("provider product review validation and domain", () => {
  it("accepte la limite minimum", async () => {
    const store = createStore();

    await expect(
      getProviderProductReviewQueue({ repository: store.repository, limit: 1 }),
    ).resolves.toHaveLength(1);
  });

  it("accepte la limite maximum", async () => {
    const store = createStore();

    await expect(
      getProviderProductReviewQueue({ repository: store.repository, limit: 100 }),
    ).resolves.toHaveLength(1);
  });

  it("refuse une limite invalide", async () => {
    await expectReviewError(
      getProviderProductReviewQueue({
        repository: createStore().repository,
        limit: 0,
      }),
      "invalid-input",
    );
  });

  it("normalise une note trimmee", () => {
    expect(normalizeProviderProductReviewNote("  prêt pour revue  ")).toBe(
      "prêt pour revue",
    );
  });

  it("normalise une note vide en null", () => {
    expect(normalizeProviderProductReviewNote("   ")).toBeNull();
  });

  it("refuse une note trop longue", async () => {
    await expectReviewError(
      reviewProviderProduct({
        repository: createStore().repository,
        providerProductId: "1",
        nextStatus: "approved",
      reviewedCategory: "motor",
        note: "x".repeat(2001),
      }),
      "invalid-input",
    );
  });
});

describe("provider product review queue", () => {
  it("liste la queue pending", async () => {
    const store = createStore([
      createProduct("1", "pending"),
      createProduct("2", "approved"),
    ]);
    const queue = await getProviderProductReviewQueue({
      repository: store.repository,
      status: "pending",
      limit: 10,
    });

    expect(queue.map((item) => item.id)).toEqual(["1"]);
  });

  it("filtre approved", async () => {
    const store = createStore([
      createProduct("1", "pending"),
      createProduct("2", "approved"),
    ]);

    await expect(
      getProviderProductReviewQueue({
        repository: store.repository,
        status: "approved",
        limit: 10,
      }),
    ).resolves.toMatchObject([{ id: "2" }]);
  });

  it("filtre rejected", async () => {
    const store = createStore([
      createProduct("1", "rejected"),
      createProduct("2", "approved"),
    ]);

    await expect(
      getProviderProductReviewQueue({
        repository: store.repository,
        status: "rejected",
        limit: 10,
      }),
    ).resolves.toMatchObject([{ id: "1" }]);
  });

  it("ordonne de maniere deterministe", async () => {
    const store = createStore([
      createProduct("b", "approved", secondDate),
      createProduct("a", "pending", secondDate),
      createProduct("c", "pending", firstDate),
    ]);
    const queue = await getProviderProductReviewQueue({
      repository: store.repository,
      limit: 10,
    });

    expect(queue.map((item) => item.id)).toEqual(["c", "a", "b"]);
  });

  it("inclut la classification", async () => {
    const queue = await getProviderProductReviewQueue({
      repository: createStore().repository,
      limit: 10,
    });

    expect(queue[0]?.classification).toEqual({
      category: "motor",
      confidence: "high",
      score: 90,
      version: "rules-v1",
    });
  });

  it("inclut la spec-rules-v3", async () => {
    const queue = await getProviderProductReviewQueue({
      repository: createStore().repository,
      limit: 10,
    });

    expect(queue[0]?.specExtraction?.extractorVersion).toBe("spec-rules-v3");
    expect(queue[0]?.specExtraction?.id).toBe("spec-1");
  });

  it("ne retourne aucun raw payload", async () => {
    const queue = await getProviderProductReviewQueue({
      repository: createStore().repository,
      limit: 10,
    });

    expect(JSON.stringify(queue)).not.toContain("rawPayload");
    expect(JSON.stringify(queue)).not.toContain("snapshot");
  });
});

describe("provider product review product read", () => {
  it("retourne un produit trouve", async () => {
    const product = await getProviderProductReviewProduct({
      repository: createStore().repository,
      providerProductId: "1",
    });

    expect(product.id).toBe("1");
  });

  it("retourne un produit sans spec extraction", async () => {
    const store = createStore([createProduct("1", "pending", firstDate, "spec-rules-v1")]);
    const product = await getProviderProductReviewProduct({
      repository: store.repository,
      providerProductId: "1",
    });

    expect(product.specExtraction).toBeNull();
  });

  it("inclut l'historique", async () => {
    const store = createStore();

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
      clock: { now: () => secondDate },
    });

    const product = await getProviderProductReviewProduct({
      repository: store.repository,
      providerProductId: "1",
    });

    expect(product.history).toHaveLength(1);
  });

  it("affiche une résolution indisponible avant retraitement local", async () => {
    const fixture = createProduct("real-motor");
    fixture.title =
      "IFlight-Moteur FPV Unibell XING2 2207, 2750KV 4S / 1750KV 6S, avec arbre en alliage de titane de 5mm";
    const product = await getProviderProductReviewProduct({
      repository: createStore([fixture]).repository,
      providerProductId: fixture.id,
    });

    expect(product.variantResolution).toEqual({
      status: "unavailable",
      candidates: [],
      resolvedVariantId: null,
      resolvedCandidate: null,
    });
  });

  it("charge la résolution ambiguë persistée après retraitement", async () => {
    const fixture = createProduct("real-motor");
    fixture.variantResolution = {
      status: "ambiguous",
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolvedVariantId: null,
      resolvedCandidate: null,
    };
    const product = await getProviderProductReviewProduct({
      repository: createStore([fixture]).repository,
      providerProductId: fixture.id,
    });

    expect(product.variantResolution).toEqual(fixture.variantResolution);
  });

  it("retourne not-found pour un produit absent", async () => {
    await expectReviewError(
      getProviderProductReviewProduct({
        repository: createStore().repository,
        providerProductId: "missing",
      }),
      "not-found",
    );
  });
});

describe("provider product review transitions", () => {
  it("applique pending vers approved", async () => {
    const result = await reviewProviderProduct({
      repository: createStore().repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
      clock: { now: () => secondDate },
    });

    expect(result.currentStatus).toBe("approved");
  });

  it("applique pending vers rejected", async () => {
    const result = await reviewProviderProduct({
      repository: createStore().repository,
      providerProductId: "1",
      nextStatus: "rejected",
    });

    expect(result.currentStatus).toBe("rejected");
  });

  it("applique approved vers pending", async () => {
    const result = await reviewProviderProduct({
      repository: createStore([createProduct("1", "approved")]).repository,
      providerProductId: "1",
      nextStatus: "pending",
    });

    expect(result.currentStatus).toBe("pending");
  });

  it("applique approved vers rejected", async () => {
    const result = await reviewProviderProduct({
      repository: createStore([createProduct("1", "approved")]).repository,
      providerProductId: "1",
      nextStatus: "rejected",
    });

    expect(result.currentStatus).toBe("rejected");
  });

  it("applique rejected vers pending", async () => {
    const result = await reviewProviderProduct({
      repository: createStore([createProduct("1", "rejected")]).repository,
      providerProductId: "1",
      nextStatus: "pending",
    });

    expect(result.currentStatus).toBe("pending");
  });

  it("applique rejected vers approved", async () => {
    const result = await reviewProviderProduct({
      repository: createStore([createProduct("1", "rejected")]).repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
    });

    expect(result.currentStatus).toBe("approved");
  });

  it("rend le meme statut idempotent", async () => {
    const result = await reviewProviderProduct({
      repository: createStore([createProduct("1", "approved")]).repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
    });

    expect(result.currentStatus).toBe("approved");
  });

  it("ne cree pas d'evenement pour le meme statut", async () => {
    const store = createStore([createProduct("1", "approved")]);

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
    });

    expect(store.events).toHaveLength(0);
  });

  it("retourne changed", async () => {
    const changed = await reviewProviderProduct({
      repository: createStore().repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
    });
    const unchanged = await reviewProviderProduct({
      repository: createStore([createProduct("1", "approved")]).repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
    });

    expect(changed.changed).toBe(true);
    expect(unchanged.changed).toBe(false);
  });
});

describe("provider product review audit", () => {
  async function createAuditEvent(note: string | null = "approved") {
    const store = createStore();

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
      note,
      clock: { now: () => thirdDate },
    });

    return store.events[0] as ProviderProductReviewEvent;
  }

  it("capture le statut precedent", async () => {
    expect((await createAuditEvent()).previousStatus).toBe("pending");
  });

  it("capture le statut suivant", async () => {
    expect((await createAuditEvent()).nextStatus).toBe("approved");
  });

  it("capture la note", async () => {
    expect((await createAuditEvent("  validé  ")).note).toBe("validé");
  });

  it("snapshot le contexte de classification", async () => {
    const event = await createAuditEvent();

    expect(event.classificationCategory).toBe("motor");
    expect(event.classificationVersion).toBe("rules-v1");
  });

  it("snapshot le contexte de spec extraction", async () => {
    const event = await createAuditEvent();

    expect(event.specExtractionId).toBe("spec-1");
    expect(event.specExtractorVersion).toBe("spec-rules-v3");
  });
});

describe("provider product review repository errors and atomicity", () => {
  it("le repository memoire persiste l'etat", async () => {
    const store = createStore();

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
      clock: { now: () => secondDate },
    });

    expect(store.products[0]?.reviewStatus).toBe("approved");
  });

  it("retourne un historique deterministe", async () => {
    const store = createStore();

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
      clock: { now: () => thirdDate },
    });
    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "1",
      nextStatus: "pending",
      clock: { now: () => secondDate },
    });

    const product = await getProviderProductReviewProduct({
      repository: store.repository,
      providerProductId: "1",
    });

    expect(product.history.map((event) => event.nextStatus)).toEqual([
      "pending",
      "approved",
    ]);
  });

  it("convertit une erreur repository inconnue en erreur sure", () => {
    const error = toSafeProviderProductReviewRepositoryError(
      new Error("raw PostgreSQL DETAIL provider_product_review_events password"),
      "Lecture de la file de revue impossible.",
    );

    expect(error.code).toBe("repository-error");
    expect(error.message).toBe("Lecture de la file de revue impossible.");
    expect(String(error)).not.toContain("provider_product_review_events");
    expect(String(error)).not.toContain("password");
  });

  it("ne retourne aucune donnee sensible dans le resultat", async () => {
    const result = await reviewProviderProduct({
      repository: createStore().repository,
      providerProductId: "1",
      nextStatus: "approved",
      reviewedCategory: "motor",
      note: "ok",
    });

    expect(JSON.stringify(result)).not.toContain("rawPayload");
    expect(JSON.stringify(result)).not.toContain("DATABASE_URL");
    expect(result).not.toHaveProperty("product");
  });

  it("ne laisse pas d'etat partiel si l'ecriture evenement echoue", async () => {
    const store = createInMemoryProviderProductReviewRepository({
      products: [createProduct("1")],
      failNextEventInsert: true,
    });

    await expectReviewError(
      reviewProviderProduct({
        repository: store.repository,
        providerProductId: "1",
        nextStatus: "approved",
      reviewedCategory: "motor",
      }),
      "repository-error",
    );

    expect(store.products[0]?.reviewStatus).toBe("pending");
    expect(store.events).toHaveLength(0);
  });
});
