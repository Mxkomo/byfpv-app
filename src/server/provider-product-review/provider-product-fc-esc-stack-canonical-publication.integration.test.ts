import type { JSONValue, TransactionSql } from "postgres";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyBuilderSelectionIds } from "../../app/[locale]/builder/builder-selection-state";
import { getBuilderResult } from "../../features/builder/builder-result";
import { testFrenchCompatTranslator } from "../../features/compatibility/test-compat-translator";
import { mapFcEscStackRow } from "../../features/catalog/get-fc-esc-stacks";
import { createPostgresFcEscStackPublicationTransactionRepository } from "../fc-esc-stack-publication/postgres-fc-esc-stack-publication-repository";
import { createProviderProductFcEscStackLifecycleService } from "../provider-product-fc-esc-stack-lifecycle/provider-product-fc-esc-stack-lifecycle";
import type { FcEscStackPublicationDraft } from "../fc-esc-stack-publication/fc-esc-stack-publication-types";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  getRuntime: vi.fn(),
  getProduct: vi.fn(),
  resolveDraft: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("./provider-product-review-runtime", () => ({
  getProviderProductReviewRuntime: mocks.getRuntime,
}));
vi.mock("./provider-product-review", () => ({
  getProviderProductReviewProduct: mocks.getProduct,
}));
vi.mock("./provider-product-fc-esc-stack-publication-draft", () => ({
  resolveProviderProductFcEscStackPublicationDraft: mocks.resolveDraft,
}));

import { publishProviderProductFcEscStackCanonicalAction } from "./provider-product-fc-esc-stack-canonical-publication-action";

const providerProductId = "20000000-0000-4000-8000-000000000007";
const publicBundleId = "78000000-0000-4000-8000-000000000001";
const sourceEventId = "50000000-0000-4000-8000-000000000007";
const publishedAt = new Date("2026-07-26T12:00:00.000Z");
const fcSpecifications = {
  controller_type: "F7",
  mcu: "STM32F722",
  gyro: "ICM42688P",
  uart_count: 6,
  motor_output_count: 8,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "Betaflight",
  has_osd: true,
  blackbox_storage_mb: 16,
  has_barometer: true,
  fc_weight_grams: 8,
};
const escSpecifications = {
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 55,
  burst_current_amps: 65,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "AM32",
  power_connector_type: "XT60",
  esc_weight_grams: 16,
};
const draft: FcEscStackPublicationDraft = {
  providerProductId,
  bundleType: "fc-esc-stack",
  integrationMode: "two-board-stack",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: "Stack nominale publiée par le workflow Review.",
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 25,
  items: [
    { role: "flight-controller", specifications: fcSpecifications },
    { role: "esc", specifications: escSpecifications },
  ],
};

type Response = { rows: readonly unknown[] };

function createTransaction() {
  const responses: Response[] = [
    { rows: [{ id: providerProductId }] },
    { rows: [{ id: sourceEventId, revision: 2 }] },
    {
      rows: [
        {
          id: "publication-1",
          provider_product_id: providerProductId,
          public_component_id: null,
          public_bundle_id: null,
          publication_status: "unpublished",
        },
      ],
    },
    { rows: [] },
    {
      rows: [
        {
          id: publicBundleId,
          slug: draft.slug,
          catalog_status: "active",
        },
      ],
    },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    {
      rows: [
        {
          provider: "fixture",
          external_product_id: "byfpv-test-lab-fc-esc-stack-v1",
          offer_scope: "listing",
          provider_variant_id: null,
          country_code: "FR",
          availability_status: "available",
          price_amount: "94.90",
          price_currency: "EUR",
          product_url: "https://byfpv-review-fixtures.invalid/stack",
          affiliate_url: null,
          current_observed_at: publishedAt,
        },
      ],
    },
    { rows: [{ id: "bundle-offer-1" }] },
    {
      rows: [
        {
          id: "publication-1",
          provider_product_id: providerProductId,
          public_component_id: null,
          public_bundle_id: publicBundleId,
          publication_status: "published",
        },
      ],
    },
    { rows: [{ id: "publication-event-1" }] },
  ];
  let index = 0;
  const queries: string[] = [];
  const parameters: unknown[][] = [];
  const execute = vi.fn(
    (strings: TemplateStringsArray, ...values: readonly unknown[]) => {
      queries.push(strings.join("?").replace(/\s+/g, " ").trim());
      parameters.push([...values]);
      return Promise.resolve(responses[index++]?.rows ?? []);
    },
  );
  const transaction = Object.assign(execute, {
    json: vi.fn((value: JSONValue) => value),
    begin: vi.fn(),
    end: vi.fn(),
  }) as unknown as TransactionSql;

  return { transaction, queries, parameters };
}

function formData(intent: "preview" | "publish") {
  const form = new FormData();
  form.set("intent", intent);
  form.set("providerProductId", providerProductId);
  form.set("extractionId", "extraction-2");
  form.set("structuredSourceRevision", "2");
  if (intent === "publish") form.set("confirmPublication", "on");
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getProduct.mockResolvedValue({
    id: providerProductId,
    reviewStatus: "approved",
    reviewedCategory: "fc-esc-stack",
  });
  mocks.resolveDraft.mockReturnValue({
    kind: "available",
    extractionId: "extraction-2",
    extractorVersion: "spec-rules-v3",
    extractedAt: publishedAt,
    draftSourceVersion: "fc-esc-stack-draft-v1",
    draft,
  });
});

describe("canonical Review FC ESC stack publication integration", () => {
  it("publishes bundle, two roles, immutable trace and one public FR offer", async () => {
    const fake = createTransaction();
    const publicationRepository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });
    const lifecycle = createProviderProductFcEscStackLifecycleService({
      publicationRepository,
      withdrawalRepository: {
        async withTransaction() {
          throw new Error("not used");
        },
      },
    });
    mocks.getRuntime.mockReturnValue({
      repository: {},
      structuredSpecSourceRepository: {
        async getFcEscStackSource() {
          return {
            revision: 2,
            currentExtractionId: "extraction-2",
          };
        },
      },
      fcEscStackLifecycle: lifecycle,
    });

    const preview = await publishProviderProductFcEscStackCanonicalAction(
      null,
      formData("preview"),
    );
    const publication =
      await publishProviderProductFcEscStackCanonicalAction(
        preview,
        formData("publish"),
      );

    expect(preview).toMatchObject({
      ok: true,
      kind: "validated-preview",
      structuredSourceRevision: 2,
    });
    expect(publication).toMatchObject({
      ok: true,
      kind: "published",
      publicBundleId,
      publicationStatus: "published",
    });

    const bundleInserts = fake.queries.filter((query) =>
      query.includes("insert into public.component_bundles"),
    );
    const itemInsertIndexes = fake.queries
      .map((query, index) =>
        query.includes("insert into public.component_bundle_items")
          ? index
          : -1,
      )
      .filter((index) => index >= 0);
    const offerInsert = fake.queries.findIndex((query) =>
      query.includes("insert into public.component_bundle_market_offers"),
    );
    const publicationUpdate = fake.queries.findIndex((query) =>
      query.includes("update private.provider_product_publications"),
    );

    expect(bundleInserts).toHaveLength(1);
    expect(itemInsertIndexes).toHaveLength(2);
    expect(itemInsertIndexes.map((index) => fake.parameters[index]?.[1])).toEqual(
      ["flight-controller", "esc"],
    );
    expect(fake.parameters[offerInsert]).toEqual(
      expect.arrayContaining([publicBundleId, "FR", "94.90", "EUR"]),
    );
    expect(fake.parameters[publicationUpdate]).toContain(sourceEventId);

    const publicMembers = mapFcEscStackRow(
      {
        id: publicBundleId,
        brand: draft.brand,
        model: draft.model,
        slug: draft.slug,
        description: draft.description,
        image_url: null,
        total_weight_grams: 25,
        catalog_status: "active",
        component_bundle_items: [
          { role: "flight-controller", specifications: fcSpecifications },
          { role: "esc", specifications: escSpecifications },
        ],
      },
      {
        market: "FR",
        offer: {
          public_bundle_id: publicBundleId,
          country_code: "FR",
          availability_status: "available",
          price_amount: "94.90",
          price_currency: "EUR",
        },
      },
    );
    const selection = {
      ...createEmptyBuilderSelectionIds(),
      escId: publicMembers.esc.id,
      flightControllerId: publicMembers.flightController.id,
    };
    const result = getBuilderResult(selection, {
      frames: [],
      propellers: [],
      motors: [],
      batteries: [],
      escs: [publicMembers.esc],
      flightControllers: [publicMembers.flightController],
      radioReceivers: [],
      videoTransmitters: [],
      gpsModules: [],
      buzzers: [],
      fpvCameras: [],
      videoAntennas: [],
      fcEscStacks: [],
      digitalVtxSystems: [],
    }, testFrenchCompatTranslator);

    expect(result.lines).toEqual([
      expect.objectContaining({
        category: "Stack FC + ESC",
        unitPriceCents: 9_490,
        unitWeightGrams: 25,
      }),
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledTimes(2);
  });
});
