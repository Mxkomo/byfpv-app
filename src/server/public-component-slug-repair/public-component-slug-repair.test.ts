import { describe, expect, it } from "vitest";
import {
  PublicComponentSlugRepairError,
  renamePublishedComponentSlug,
} from "./public-component-slug-repair";
import type {
  PublicComponentSlugRepairInput,
  PublicComponentSlugRepairRepository,
} from "./public-component-slug-repair-types";

type State = {
  component: {
    id: string;
    category: string;
    brand: string;
    model: string;
    slug: string;
    catalogStatus: string;
    specifications: Record<string, unknown>;
  };
  publication: {
    id: string;
    providerProductId: string;
    publicComponentId: string;
    publicationStatus: string;
    structuredSourceRevision: number;
  };
  aliases: Array<{ componentId: string; aliasSlug: string; reason: string }>;
  events: Array<{
    componentId: string;
    oldSlug: string;
    newSlug: string;
    reason: string;
    createdBy: string;
  }>;
  reviewStatus: string;
  variantStatus: string;
  marketOfferScope: string;
};

const oldSlug = "supplier-title-2750kv-4s-1750kv-6s";
const newSlug = "iflight-xing2-2207-1750kv";

function input(
  overrides: Partial<PublicComponentSlugRepairInput> = {},
): PublicComponentSlugRepairInput {
  return {
    componentId: "component-1",
    providerProductId: "product-1",
    publicationId: "publication-1",
    expectedOldSlug: oldSlug,
    newSlug,
    expectedBrand: "iFlight",
    expectedModel: "XING2 2207 1750KV",
    expectedCategory: "motor",
    expectedStructuredSourceRevision: 4,
    reason: "slug-integrity-repair",
    createdBy: "administrative-slug-repair",
    ...overrides,
  };
}

function initialState(): State {
  return {
    component: {
      id: "component-1",
      category: "motor",
      brand: "iFlight",
      model: "XING2 2207 1750KV",
      slug: oldSlug,
      catalogStatus: "active",
      specifications: { kv: 1750, motor_weight_grams: 30.5 },
    },
    publication: {
      id: "publication-1",
      providerProductId: "product-1",
      publicComponentId: "component-1",
      publicationStatus: "published",
      structuredSourceRevision: 4,
    },
    aliases: [],
    events: [],
    reviewStatus: "approved",
    variantStatus: "resolved",
    marketOfferScope: "listing",
  };
}

function memoryRepository(
  state: State,
  options: { failEvent?: boolean; otherCanonicalSlug?: string } = {},
): PublicComponentSlugRepairRepository {
  return {
    async withTransaction(operation) {
      const working = structuredClone(state);
      const result = await operation({
        async lockComponent(componentId) {
          return working.component.id === componentId
            ? { ...working.component }
            : null;
        },
        async lockSlugNamespaces() {},
        async getPublication(publicationId) {
          return working.publication.id === publicationId
            ? { ...working.publication }
            : null;
        },
        async findComponentBySlug(slug) {
          if (working.component.slug === slug) {
            return { id: working.component.id };
          }

          return options.otherCanonicalSlug === slug
            ? { id: "component-2" }
            : null;
        },
        async findAlias(slug) {
          const alias = working.aliases.find((item) => item.aliasSlug === slug);
          return alias ? { ...alias } : null;
        },
        async hasEquivalentIdentityEvent(repair) {
          return working.events.some(
            (event) =>
              event.componentId === repair.componentId &&
              event.oldSlug === repair.expectedOldSlug &&
              event.newSlug === repair.newSlug &&
              event.reason === repair.reason &&
              event.createdBy === repair.createdBy,
          );
        },
        async updateCanonicalSlug(repair) {
          if (working.component.slug !== repair.expectedOldSlug) {
            throw new Error("concurrent update");
          }
          working.component.slug = repair.newSlug;
        },
        async insertAlias(alias) {
          working.aliases.push({ ...alias });
        },
        async insertIdentityEvent(repair) {
          if (options.failEvent) {
            throw new Error("event failure");
          }
          working.events.push({
            componentId: repair.componentId,
            oldSlug: repair.expectedOldSlug,
            newSlug: repair.newSlug,
            reason: repair.reason,
            createdBy: repair.createdBy,
          });
        },
      });

      Object.assign(state, working);
      return result;
    },
  };
}

describe("published component slug repair", () => {
  it("renames the existing component atomically and preserves unrelated business data", async () => {
    const state = initialState();
    const preserved = {
      specifications: structuredClone(state.component.specifications),
      publication: structuredClone(state.publication),
      reviewStatus: state.reviewStatus,
      variantStatus: state.variantStatus,
      marketOfferScope: state.marketOfferScope,
    };

    const result = await renamePublishedComponentSlug({
      repository: memoryRepository(state),
      input: input(),
    });

    expect(result.changed).toBe(true);
    expect(state.component).toMatchObject({ id: "component-1", slug: newSlug });
    expect(state.aliases).toEqual([
      {
        componentId: "component-1",
        aliasSlug: oldSlug,
        reason: "slug-integrity-repair",
      },
    ]);
    expect(state.events).toHaveLength(1);
    expect({
      specifications: state.component.specifications,
      publication: state.publication,
      reviewStatus: state.reviewStatus,
      variantStatus: state.variantStatus,
      marketOfferScope: state.marketOfferScope,
    }).toEqual(preserved);
  });

  it("is an explicit no-op on a second equivalent execution", async () => {
    const state = initialState();
    const repository = memoryRepository(state);

    await renamePublishedComponentSlug({ repository, input: input() });
    const second = await renamePublishedComponentSlug({
      repository,
      input: input(),
    });

    expect(second.changed).toBe(false);
    expect(state.aliases).toHaveLength(1);
    expect(state.events).toHaveLength(1);
  });

  it.each([
    ["unexpected old slug", { slug: "third-slug" }, input()],
    ["unexpected brand", { brand: "Other" }, input()],
    ["unexpected model", { model: "Other" }, input()],
  ])("rejects %s", async (_label, componentPatch, repair) => {
    const state = initialState();
    Object.assign(state.component, componentPatch);

    await expect(
      renamePublishedComponentSlug({
        repository: memoryRepository(state),
        input: repair,
      }),
    ).rejects.toBeInstanceOf(PublicComponentSlugRepairError);
    expect(state.aliases).toHaveLength(0);
    expect(state.events).toHaveLength(0);
  });

  it("rejects a canonical slug owned by another component", async () => {
    const state = initialState();

    await expect(
      renamePublishedComponentSlug({
        repository: memoryRepository(state, {
          otherCanonicalSlug: newSlug,
        }),
        input: input(),
      }),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(state.component.slug).toBe(oldSlug);
  });

  it("rejects an alias owned by another component", async () => {
    const state = initialState();
    state.aliases.push({
      componentId: "component-2",
      aliasSlug: newSlug,
      reason: "other",
    });

    await expect(
      renamePublishedComponentSlug({
        repository: memoryRepository(state),
        input: input(),
      }),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(state.component.slug).toBe(oldSlug);
  });

  it("rolls back both the slug and alias when event insertion fails", async () => {
    const state = initialState();

    await expect(
      renamePublishedComponentSlug({
        repository: memoryRepository(state, { failEvent: true }),
        input: input(),
      }),
    ).rejects.toMatchObject({ code: "repository-error" });
    expect(state.component.slug).toBe(oldSlug);
    expect(state.aliases).toHaveLength(0);
    expect(state.events).toHaveLength(0);
  });

  it("runs a dry-run with no write", async () => {
    const state = initialState();
    const result = await renamePublishedComponentSlug({
      repository: memoryRepository(state),
      input: input(),
      dryRun: true,
    });

    expect(result).toMatchObject({ dryRun: true, changed: false });
    expect(state.component.slug).toBe(oldSlug);
    expect(state.aliases).toHaveLength(0);
    expect(state.events).toHaveLength(0);
  });
});
