import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBuilderCatalogsFixture } from "../../../builder-test-fixtures";

const { loadBuilderCatalogs, getActiveMarketCountryCode, loadBestMarketOffersSafely, loadAllTargetMarketOffersSafely } =
  vi.hoisted(() => ({
    loadBuilderCatalogs: vi.fn(),
    getActiveMarketCountryCode: vi.fn(),
    loadBestMarketOffersSafely: vi.fn(),
    loadAllTargetMarketOffersSafely: vi.fn(),
  }));

vi.mock("../../../load-builder-catalogs", () => ({ loadBuilderCatalogs }));
vi.mock("@/lib/market/market-server", () => ({ getActiveMarketCountryCode }));
vi.mock("@/features/builder/format-component-price", () => ({
  formatComponentPrice: (cents: number) => `${cents}`,
}));
vi.mock("@/features/builder/builder-public-market-offer", () => ({
  createBuilderPublicMarketOfferTargetKey: (type: string, id: string) => `${type}:${id}`,
}));
vi.mock("@/server/builder-public-market-offers", () => ({
  loadBestMarketOffersSafely,
  loadAllTargetMarketOffersSafely,
}));
vi.mock("next-intl/server", () => ({
  getLocale: () => Promise.resolve("fr"),
  getTranslations: () => Promise.resolve((key: string) => key),
}));

const stack = {
  id: "10000000-0000-4000-8000-000000000001",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: null,
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 25,
  priceCents: 9490,
  market: "FR" as const,
  catalogStatus: "active" as const,
  flightControllerSpecifications: {
    controller_type: "Standalone FC",
    mcu: "F7",
    gyro: "ICM42688P",
    uart_count: 5,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 8,
  },
  escSpecifications: {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 55,
    burst_current_amps: 65,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 17,
  },
};

describe("FcEscStackDetailPage config failure", () => {
  beforeEach(() => {
    loadBuilderCatalogs
      .mockReset()
      .mockResolvedValue(createBuilderCatalogsFixture({ fcEscStacks: [stack] }));
    getActiveMarketCountryCode.mockReset().mockResolvedValue("FR");
    // The safe loaders log a failure and degrade to "no offers" themselves
    // (see load-market-offers-safely.test.ts); pages only pass it through.
    loadBestMarketOffersSafely.mockReset().mockResolvedValue({});
    loadAllTargetMarketOffersSafely.mockReset().mockResolvedValue([]);
  });

  it("rend la page sans planter quand les offres sont indisponibles", async () => {
    const { default: FcEscStackDetailPage } = await import("./page");

    await expect(
      FcEscStackDetailPage({ params: Promise.resolve({ slug: stack.slug }) }),
    ).resolves.toBeTruthy();
  });
});
