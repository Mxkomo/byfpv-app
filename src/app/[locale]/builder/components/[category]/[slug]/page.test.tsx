import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import messagesEn from "../../../../../../../messages/en.json";
import { createBuilderCatalogsFixture } from "../../../builder-test-fixtures";
import type { BuilderComponentDetail } from "../../../builder-component-detail";

vi.mock("next-intl/server", () => ({
  getLocale: vi.fn().mockResolvedValue("fr"),
  getTranslations: vi.fn().mockResolvedValue((key: string) => key),
}));

const {
  loadBuilderCatalogs,
  resolveBuilderComponentDetail,
  getActiveMarketCountryCode,
  loadBestMarketOffersSafely, loadAllTargetMarketOffersSafely,
  loadComponentFamilies,
} = vi.hoisted(() => ({
  loadBuilderCatalogs: vi.fn(),
  resolveBuilderComponentDetail: vi.fn(),
  getActiveMarketCountryCode: vi.fn(),
  loadBestMarketOffersSafely: vi.fn(),
    loadAllTargetMarketOffersSafely: vi.fn(),
  loadComponentFamilies: vi.fn(),
}));

vi.mock("@/features/catalog/load-component-families", () => ({ loadComponentFamilies }));

vi.mock("../../../load-builder-catalogs", () => ({ loadBuilderCatalogs }));
vi.mock("../../../builder-component-detail", () => ({ resolveBuilderComponentDetail }));
vi.mock("@/lib/market/market-server", () => ({ getActiveMarketCountryCode }));
// Partial: the page's own imports (builder-selection-adapters, ...) read the
// module's other exports now that Vitest resolves "@/" to the same file.
vi.mock("@/features/builder/builder-component-routes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/builder/builder-component-routes")>()),
  isBuilderComponentRouteSlug: (value: string) =>
    ["frame", "propeller", "motor", "battery", "esc", "flight-controller",
      "radio-receiver", "video-transmitter", "gps-module", "buzzer",
      "fpv-camera", "video-antenna"].includes(value),
}));
vi.mock("@/features/builder/format-component-price", () => ({
  formatComponentPrice: (cents: number) => `${cents}`,
}));
vi.mock("@/features/builder/builder-public-market-offer", () => ({
  createBuilderPublicMarketOfferTargetKey: (type: string, id: string) => `${type}:${id}`,
}));
vi.mock("@/features/catalog/get-component-slug-alias", () => ({
  createActiveComponentSlugAliasRedirectPath: vi.fn(),
  resolveActiveComponentSlugAlias: vi.fn(),
}));
vi.mock("@/server/builder-public-market-offers", () => ({
  loadBestMarketOffersSafely,
  loadAllTargetMarketOffersSafely,
}));

const detail: BuilderComponentDetail = {
  categorySlug: "frame",
  displayCategorySlug: "frame",
  categoryLabel: "Frame",
  selectionRoute: "/builder/select/frame",
  componentId: "10000000-0000-4000-8000-000000000001",
  componentSlug: "byfpv-test-lab-frame",
  brand: "ByFPV Test Lab",
  model: "Frame",
  description: "Description",
  imageUrl: null,
  priceCents: 5990,
  weightGrams: 120,
  formattedWeight: "120 g",
  specificationRows: [],
};

describe("BuilderComponentDetailPage config failure", () => {
  beforeEach(() => {
    loadBuilderCatalogs.mockReset().mockResolvedValue(createBuilderCatalogsFixture());
    resolveBuilderComponentDetail.mockReset().mockReturnValue(detail);
    getActiveMarketCountryCode.mockReset().mockResolvedValue("FR");
    // The safe loaders log a failure and degrade to "no offers" themselves
    // (see load-market-offers-safely.test.ts); pages only pass it through.
    loadBestMarketOffersSafely.mockReset().mockResolvedValue({});
    loadAllTargetMarketOffersSafely.mockReset().mockResolvedValue([]);
    loadComponentFamilies.mockReset().mockResolvedValue([]);
  });

  it("rend la page sans planter quand les offres sont indisponibles", async () => {
    const { default: BuilderComponentDetailPage } = await import("./page");

    await expect(
      BuilderComponentDetailPage({
        params: Promise.resolve({ category: "frame", slug: detail.componentSlug }),
      }),
    ).resolves.toBeTruthy();
  });
});

describe("BuilderComponentDetailPage product families", () => {
  const family = {
    id: "family-1",
    categorySlug: "video-antenna",
    brand: "RushFPV",
    name: "Cherry II",
    slug: "rushfpv-cherry-ii",
    description: null,
    imageUrl: null,
    updatedAt: "2026-10-31T00:00:00Z",
    memberSlugs: ["rushfpv-cherry-2-sma", "rushfpv-cherry-2-mmcx"],
  };
  const antenna = (slug: string, connector: string, length: number, priceCents: number) =>
    ({
      id: `id-${slug}`,
      slug,
      brand: "RushFPV",
      model: `Cherry II ${connector}`,
      priceCents,
      specifications: { connector_type: connector, polarization: "LHCP/RHCP", antenna_length_mm: length },
    }) as never;
  const variantDetail = (slug: string): BuilderComponentDetail => ({
    ...detail,
    categorySlug: "video-antenna",
    displayCategorySlug: "video-antenna",
    categoryLabel: "Antenne vidéo",
    componentId: `id-${slug}`,
    componentSlug: slug,
    brand: "RushFPV",
    model: slug === "rushfpv-cherry-2-sma" ? "Cherry II SMA" : "Cherry II MMCX",
  });

  beforeEach(() => {
    loadBuilderCatalogs.mockReset().mockResolvedValue(
      createBuilderCatalogsFixture({
        videoAntennas: [
          antenna("rushfpv-cherry-2-sma", "SMA", 123, 1290),
          antenna("rushfpv-cherry-2-mmcx", "MMCX", 85, 990),
        ],
      }),
    );
    resolveBuilderComponentDetail
      .mockReset()
      .mockImplementation((_category: string, slug: string) =>
        family.memberSlugs.includes(slug) ? variantDetail(slug) : null,
      );
    getActiveMarketCountryCode.mockReset().mockResolvedValue("FR");
    loadBestMarketOffersSafely.mockReset().mockResolvedValue({});
    loadAllTargetMarketOffersSafely.mockReset().mockResolvedValue([]);
    loadComponentFamilies.mockReset().mockResolvedValue([family]);
  });

  it("la page famille affiche sa variante la moins chère", async () => {
    const { default: BuilderComponentDetailPage } = await import("./page");

    await expect(
      BuilderComponentDetailPage({
        params: Promise.resolve({ category: "video-antenna", slug: "rushfpv-cherry-ii" }),
      }),
    ).resolves.toBeTruthy();
    expect(resolveBuilderComponentDetail).toHaveBeenCalledWith(
      "video-antenna",
      "rushfpv-cherry-2-mmcx",
      expect.anything(),
    );
  });

  it("la page famille est canonique sur elle-même, titrée du nom de famille", async () => {
    const { generateMetadata } = await import("./page");
    const metadata = await generateMetadata({
      params: Promise.resolve({ category: "video-antenna", slug: "rushfpv-cherry-ii" }),
    });

    expect(metadata.title).toBe("RushFPV Cherry II — video-antenna | ByFPV");
    expect(metadata.alternates?.canonical).toBe("/builder/components/video-antenna/rushfpv-cherry-ii");
  });

  it("une page de variante garde son titre mais pointe canonical et hreflang vers la famille", async () => {
    const { generateMetadata } = await import("./page");
    const metadata = await generateMetadata({
      params: Promise.resolve({ category: "video-antenna", slug: "rushfpv-cherry-2-sma" }),
    });

    expect(metadata.title).toBe("RushFPV Cherry II SMA — video-antenna | ByFPV");
    expect(metadata.alternates?.canonical).toBe("/builder/components/video-antenna/rushfpv-cherry-ii");
    expect(metadata.alternates?.languages).toMatchObject({
      en: "/en/builder/components/video-antenna/rushfpv-cherry-ii",
      "x-default": "/builder/components/video-antenna/rushfpv-cherry-ii",
    });
  });

  it("un produit sans famille reste canonique sur lui-même", async () => {
    loadComponentFamilies.mockResolvedValue([]);
    const { generateMetadata } = await import("./page");
    const metadata = await generateMetadata({
      params: Promise.resolve({ category: "video-antenna", slug: "rushfpv-cherry-2-sma" }),
    });

    expect(metadata.alternates?.canonical).toBe("/builder/components/video-antenna/rushfpv-cherry-2-sma");
  });
});

describe("BuilderComponentDetailPage English metadata", () => {
  const family = {
    id: "family-1",
    categorySlug: "video-antenna",
    brand: "RushFPV",
    name: "Cherry II",
    slug: "rushfpv-cherry-ii",
    description: null,
    imageUrl: null,
    updatedAt: "2026-10-31T00:00:00Z",
    memberSlugs: ["rushfpv-cherry-2-sma"],
  };
  const antennaDetail: BuilderComponentDetail = {
    ...detail,
    categorySlug: "video-antenna",
    displayCategorySlug: "video-antenna",
    categoryLabel: "Antenne vidéo",
    componentId: "id-sma",
    componentSlug: "rushfpv-cherry-2-sma",
    brand: "RushFPV",
    model: "Cherry II SMA",
    description: "",
  };

  beforeEach(() => {
    vi.mocked(getLocale).mockResolvedValue("en");
    vi.mocked(getTranslations).mockImplementation((async (namespace: string) =>
      createTranslator({ locale: "en", messages: messagesEn, namespace: namespace as never })) as never);
    loadBuilderCatalogs.mockReset().mockResolvedValue(
      createBuilderCatalogsFixture({
        videoAntennas: [
          {
            id: "id-sma",
            slug: "rushfpv-cherry-2-sma",
            model: "Cherry II SMA",
            priceCents: null,
            specifications: { connector_type: "SMA", polarization: "LHCP/RHCP", antenna_length_mm: 123 },
          } as never,
        ],
      }),
    );
    resolveBuilderComponentDetail.mockReset().mockImplementation((_category: string, slug: string) =>
      slug === "rushfpv-cherry-2-sma" ? antennaDetail : null,
    );
    loadComponentFamilies.mockReset().mockResolvedValue([family]);
  });

  it("traduit le libellé de catégorie des pages famille et variante", async () => {
    const { generateMetadata } = await import("./page");

    for (const slug of ["rushfpv-cherry-ii", "rushfpv-cherry-2-sma"]) {
      const metadata = await generateMetadata({
        params: Promise.resolve({ category: "video-antenna", slug }),
      });
      const name = slug === "rushfpv-cherry-ii" ? "RushFPV Cherry II" : "RushFPV Cherry II SMA";

      expect(metadata.title).toBe(`${name} — Video Antenna | ByFPV`);
      expect(metadata.openGraph?.title).toBe(`${name} — Video Antenna`);
      expect(metadata.description).toBe(messagesEn.Builder.detail.metaDescriptionFallback);
      expect(metadata.alternates?.canonical).toBe("/en/builder/components/video-antenna/rushfpv-cherry-ii");
      expect(JSON.stringify(metadata)).not.toMatch(/Antenne|vidéo/);
    }
  });

  it("traduit « Stack FC + ESC » pour un FC vendu en stack", async () => {
    loadComponentFamilies.mockResolvedValue([]);
    resolveBuilderComponentDetail.mockReturnValue({
      ...detail,
      categorySlug: "flight-controller",
      displayCategorySlug: "fc-esc-stack",
      categoryLabel: "Stack FC + ESC",
      brand: "SpeedyBee",
      model: "F405 V4",
    });
    const { generateMetadata } = await import("./page");
    const metadata = await generateMetadata({
      params: Promise.resolve({ category: "flight-controller", slug: "speedybee-f405-v4" }),
    });

    expect(metadata.title).toBe("SpeedyBee F405 V4 — FC + ESC Stack | ByFPV");
  });
});
