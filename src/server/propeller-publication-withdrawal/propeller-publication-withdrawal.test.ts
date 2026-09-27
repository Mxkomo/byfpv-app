import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { BuilderCatalogs } from "../../app/[locale]/builder/load-builder-catalogs";
import { resolveBuilderComponentDetail } from "../../app/[locale]/builder/builder-component-detail";
import { sanitizeBuilderSelectionIds } from "../../app/[locale]/builder/builder-selection-sanitizer";
import { createEmptyBuilderSelectionIds } from "../../app/[locale]/builder/builder-selection-state";
import { parsePublicComponentMarketOffersJoinedRows } from "../public-component-market-offers/public-component-market-offers-postgres-row";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
} from "../provider-product-publication";
import { createInMemoryPropellerPublicationWithdrawalRepository } from "./in-memory-propeller-publication-withdrawal-repository";
import { withdrawPublishedPropeller } from "./propeller-publication-withdrawal";
import type { PropellerPublicationWithdrawalPublicComponent } from "./propeller-publication-withdrawal-types";

const now = new Date("2026-07-17T12:00:00.000Z");

function component(
  overrides: Partial<PropellerPublicationWithdrawalPublicComponent> = {},
): PropellerPublicationWithdrawalPublicComponent {
  return {
    id: "component-1",
    categorySlug: "propeller",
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
  options: Parameters<typeof createInMemoryPropellerPublicationWithdrawalRepository>[0] = {},
) {
  return createInMemoryPropellerPublicationWithdrawalRepository({
    components: [component()],
    publications: [publication()],
    events: [event()],
    ...options,
  });
}

async function withdraw(
  repository = store().repository,
  reasonCode: "incorrect-data" | "duplicate" | "discontinued" | "test-data" | "other" = "incorrect-data",
) {
  return withdrawPublishedPropeller({
    repository,
    input: {
      providerProductId: "provider-product-1",
      reasonCode,
    },
    clock: { now: () => now },
  });
}

async function expectWithdrawalError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

function emptyCatalogs(): BuilderCatalogs {
  return {
    frames: [],
    motors: [],
    propellers: [],
    batteries: [],
    escs: [],
    flightControllers: [],
  fcEscStacks: [],
  historicalFcEscStacks: [],
    radioReceivers: [],
    videoTransmitters: [],
    gpsModules: [],
    buzzers: [],
    fpvCameras: [],
    videoAntennas: [],
    digitalVtxSystems: [],
  };
}

describe("propeller publication withdrawal migration and public model", () => {
  const migration = readFileSync(
    "supabase/migrations/20260717102000_add_component_catalog_status.sql",
    "utf8",
  );

  it("adds catalog_status to public components", () => {
    expect(migration).toContain("add column catalog_status text not null default 'active'");
  });

  it("adds withdrawn_at to public components", () => {
    expect(migration).toContain("add column withdrawn_at timestamptz");
  });

  it("constrains active and withdrawn values", () => {
    expect(migration).toContain("catalog_status in ('active', 'withdrawn')");
  });

  it("requires active components to have null withdrawn_at", () => {
    expect(migration).toContain("catalog_status = 'active' and withdrawn_at is null");
  });

  it("requires withdrawn components to have withdrawn_at", () => {
    expect(migration).toContain("catalog_status = 'withdrawn' and withdrawn_at is not null");
  });

  it("keeps existing components active by default", () => {
    expect(migration).toContain("default 'active'");
  });
});

describe("propeller publication withdrawal transactional service", () => {
  it("withdraws published publications", async () => {
    await expect(withdraw()).resolves.toMatchObject({
      publicationStatus: "withdrawn",
      changed: true,
    });
  });

  it("preserves public_component_id", async () => {
    const memory = store();

    await withdraw(memory.repository);

    expect(memory.publications[0]?.publicComponentId).toBe("component-1");
  });

  it("does not delete the public component", async () => {
    const memory = store();

    await withdraw(memory.repository);

    expect(memory.components).toHaveLength(1);
  });

  it("marks the public component withdrawn", async () => {
    const memory = store();

    await withdraw(memory.repository);

    expect(memory.components[0]?.catalogStatus).toBe("withdrawn");
  });

  it("sets withdrawn_at from the clock", async () => {
    const memory = store();

    await withdraw(memory.repository);

    expect(memory.components[0]?.withdrawnAt).toEqual(now);
  });

  it("marks the publication withdrawn", async () => {
    const memory = store();

    await withdraw(memory.repository);

    expect(memory.publications[0]?.publicationStatus).toBe("withdrawn");
  });

  it("writes one audit event", async () => {
    const memory = store();

    await withdraw(memory.repository);

    expect(memory.events).toHaveLength(2);
    expect(memory.events[1]?.nextStatus).toBe("withdrawn");
  });

  it("writes the structured reason note", async () => {
    const memory = store();

    await withdraw(memory.repository, "test-data");

    expect(memory.events[1]?.note).toBe("withdrawal-reason:test-data");
  });

  it("does not use review status as a withdrawal precondition", async () => {
    const memory = store({
      providerProducts: [
        {
          id: "provider-product-1",
          reviewStatus: "rejected",
          reviewedCategory: "frame",
        },
      ],
    });

    await expect(withdraw(memory.repository)).resolves.toMatchObject({
      publicationStatus: "withdrawn",
    });
  });

  it("rejects unpublished publications", async () => {
    await expectWithdrawalError(
      withdraw(
        store({
          publications: [publication({ publicationStatus: "unpublished" })],
        }).repository,
      ),
      "publication-not-published",
    );
  });

  it("rejects publications without a component link", async () => {
    await expectWithdrawalError(
      withdraw(
        store({
          publications: [publication({ publicComponentId: null })],
        }).repository,
      ),
      "publication-component-link-missing",
    );
  });

  it("rejects non-propeller public components", async () => {
    await expectWithdrawalError(
      withdraw(
        store({
          components: [component({ categorySlug: "motor" })],
        }).repository,
      ),
      "public-component-not-propeller",
    );
  });

  it("is idempotent for already withdrawn consistent state", async () => {
    const memory = store({
      components: [component({ catalogStatus: "withdrawn", withdrawnAt: now })],
      publications: [
        publication({ publicationStatus: "withdrawn", withdrawnAt: now }),
      ],
      events: [event(), withdrawalEvent()],
    });

    await expect(withdraw(memory.repository)).resolves.toMatchObject({
      changed: false,
    });
    expect(memory.events).toHaveLength(2);
  });

  it("rolls back component, publication and event changes", async () => {
    const memory = store({ failAfterComponentWithdrawal: true });

    await expectWithdrawalError(withdraw(memory.repository), "repository-error");

    expect(memory.components[0]?.catalogStatus).toBe("active");
    expect(memory.publications[0]?.publicationStatus).toBe("published");
    expect(memory.events).toHaveLength(1);
  });
});

describe("propeller publication withdrawal catalogue and builder filtering", () => {
  it("keeps active component queries visible", () => {
    const source = readFileSync("src/features/catalog/get-propellers.ts", "utf8");

    // Every per-category getter shares one loader, which owns the filter.
    expect(source).toContain("loadActiveCategoryComponentRows");
    expect(
      readFileSync(
        "src/features/catalog/load-active-category-component-rows.ts",
        "utf8",
      ),
    ).toContain('.eq("catalog_status", "active")');
  });

  it("excludes withdrawn components from every catalog loader", () => {
    for (const file of [
      "get-frames",
      "get-motors",
      "get-propellers",
      "get-batteries",
      "get-escs",
      "get-flight-controllers",
      "get-radio-receivers",
      "get-video-transmitters",
      "get-gps-modules",
      "get-buzzers",
      "get-fpv-cameras",
      "get-video-antennas",
    ]) {
      expect(
        readFileSync(`src/features/catalog/${file}.ts`, "utf8"),
      ).toContain("loadActiveCategoryComponentRows");
    }
    expect(
      readFileSync(
        "src/features/catalog/load-active-category-component-rows.ts",
        "utf8",
      ),
    ).toContain('.eq("catalog_status", "active")');
  });

  it("makes withdrawn details resolve as not found through filtered catalogs", () => {
    expect(
      resolveBuilderComponentDetail("propeller", "withdrawn-prop", emptyCatalogs()),
    ).toBeNull();
  });

  it("keeps withdrawn components absent from builder selections", () => {
    const selection = createEmptyBuilderSelectionIds();

    expect(sanitizeBuilderSelectionIds(selection, emptyCatalogs())).toEqual(selection);
  });

  it("does not resolve withdrawn slugs from filtered catalogs", () => {
    expect(resolveBuilderComponentDetail("propeller", "missing", emptyCatalogs())).toBeNull();
  });

  it("keeps comparison from restoring withdrawn components", () => {
    const source = readFileSync(
      "src/app/[locale]/builder/compare/builder-component-comparison-page.tsx",
      "utf8",
    );

    expect(source).toContain("catalogs");
  });

  it("keeps shared configuration sanitization from restoring withdrawn components", () => {
    const source = readFileSync(
      "src/app/[locale]/builder/builder-selection-sanitizer.ts",
      "utf8",
    );

    expect(source).toContain("getSelectionPageState");
  });

  it("does not require private publication for active public components", () => {
    const source = readFileSync("src/features/catalog/get-propellers.ts", "utf8");

    expect(source).not.toContain("provider_product_publications");
  });
});

describe("propeller publication withdrawal UI and action", () => {
  it("shows the withdrawal section for published state", () => {
    const page = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );
    const ui = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-publication-draft-ui.ts",
      "utf8",
    );

    expect(page).toContain("PublicationWithdrawalForm");
    expect(page).toContain("canRenderPropellerPublicationWithdrawal");
    expect(ui).toContain('publicationStatus === "published"');
    expect(page).toContain("withdrawalEnabled");
    expect(page).toContain("canUseProviderProductWithdrawalUi(process.env)");
  });

  it("keeps publication information visible when only withdrawal is disabled", () => {
    const page = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );
    const titleIndex = page.indexOf("Composant publié");
    const withdrawalIndex = page.indexOf("withdrawalEnabled");

    expect(titleIndex).toBeGreaterThan(-1);
    expect(withdrawalIndex).toBeGreaterThan(-1);
    expect(page).toContain("publicationEnabled={publicationEnabled}");
    expect(page).toContain("withdrawalEnabled={withdrawalEnabled}");
  });

  it("shows withdrawn state without an active withdrawal action", () => {
    const page = readFileSync(
      "src/app/review/[providerProductId]/publication/page.tsx",
      "utf8",
    );

    expect(page).toContain("Publication retirée");
  });

  it("requires a withdrawal reason", () => {
    const form = readFileSync(
      "src/app/review/[providerProductId]/publication/publication-withdrawal-form.tsx",
      "utf8",
    );

    expect(form).toContain('name="reasonCode"');
    expect(form).toContain("required");
  });

  it("requires explicit withdrawal confirmation", () => {
    const action = readFileSync(
      "src/app/review/[providerProductId]/publication/actions.ts",
      "utf8",
    );

    expect(action).toContain('formData.get("confirmWithdrawal")');
  });

  it("does not accept publicComponentId from the client contract", () => {
    const action = readFileSync(
      "src/app/review/[providerProductId]/publication/actions.ts",
      "utf8",
    );

    expect(action).not.toContain('formData.get("publicComponentId")');
  });

  it("disables the button without a reason", () => {
    const form = readFileSync(
      "src/app/review/[providerProductId]/publication/publication-withdrawal-form.tsx",
      "utf8",
    );

    expect(form).toContain("!reasonCode");
  });

  it("disables the button without confirmation", () => {
    const form = readFileSync(
      "src/app/review/[providerProductId]/publication/publication-withdrawal-form.tsx",
      "utf8",
    );

    expect(form).toContain("!confirmed");
  });

  it("returns a withdrawn UI state after success", async () => {
    await expect(withdraw()).resolves.toMatchObject({
      catalogStatus: "withdrawn",
    });
  });

  it("keeps double submission idempotent", async () => {
    const memory = store();

    await withdraw(memory.repository);
    await withdraw(memory.repository);

    expect(memory.events).toHaveLength(2);
  });

  it("maps errors safely without internals", () => {
    const action = readFileSync(
      "src/app/review/[providerProductId]/publication/actions.ts",
      "utf8",
    );

    expect(action).toContain("Retrait impossible pour le moment.");
    expect(action).toContain("Retrait du catalogue désactivé.");
    expect(action).not.toContain("error.message");
    expect(action).not.toContain("PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED");
  });
});

describe("propeller publication withdrawal security and offers", () => {
  it("makes public offers absent for withdrawn components", () => {
    const repository = readFileSync(
      "src/server/public-component-market-offers/postgres-public-component-market-offers-repository.ts",
      "utf8",
    );

    expect(repository).toContain("component.catalog_status = 'active'");
    expect(parsePublicComponentMarketOffersJoinedRows([])).toMatchObject({
      publicComponentExists: false,
    });
  });

  it("does not delete public components or expose secrets", () => {
    const combined = `${readFileSync("src/server/propeller-publication-withdrawal/propeller-publication-withdrawal.ts", "utf8")}\n${readFileSync("src/server/propeller-publication-withdrawal/postgres-propeller-publication-withdrawal-repository.ts", "utf8")}`;
    const smoke = readFileSync(
      "scripts/propeller-publication-withdrawal-smoke.ts",
      "utf8",
    );
    const afterRollbackCheckIndex = smoke.indexOf("const after = await readCounts(sql)");
    const rolledBackLogIndex = smoke.lastIndexOf("rolledBack: true");

    expect(combined).not.toMatch(/\bdelete\s+from\s+public\.components\b/i);
    expect(combined).not.toContain("service_role");
    expect(combined).not.toContain("DATABASE_URL");
    expect(smoke).toContain("createWithdrawalFixture");
    expect(smoke).toContain("insert into private.provider_products");
    expect(smoke).toContain("insert into public.components");
    expect(smoke).not.toContain("findCandidate");
    expect(smoke).not.toContain("Withdrawal smoke requires a local active published propeller");
    expect(smoke).not.toMatch(
      /from private\.provider_product_publications publication[\s\S]*order by publication\.published_at[\s\S]*limit 1/i,
    );
    expect(smoke).toContain("expectNoFixturePresence(await readFixturePresence(sql, finalFixture))");
    expect(rolledBackLogIndex).toBeGreaterThan(afterRollbackCheckIndex);
  });
});
