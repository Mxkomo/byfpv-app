// Every opengraph-image route renders a real PNG with sharp restricted exactly
// as in production (guarded-sharp, loaded process-wide at server start).
// Regression: with the SVG buffer loader blocked, next/og's
// `sharp(svg).png()` failed and every share card answered 500 in production.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "@/server/images/guarded-sharp";
import {
  catalogs,
  frame,
} from "@/features/builder/builder-result-test-fixtures";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const IMAGE_URL = "https://images.example.test/part.jpg";

const shares = vi.hoisted(() => ({
  loadCommunityPostShare: vi.fn(),
  loadSharedBuildShare: vi.fn(),
  loadComponentShare: vi.fn(),
  loadStackShare: vi.fn(),
}));

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));
vi.mock("../share-card/share-card-data", () => shares);
vi.mock("./share-card-data", () => shares);
vi.mock("../[locale]/builder/load-builder-catalogs", () => ({
  loadBuilderCatalogs: async () => ({
    ...catalogs,
    frames: [{ ...frame, slug: "speedybee-master-5-v2", imageUrl: IMAGE_URL }],
  }),
}));

let jpeg: Buffer;

beforeAll(async () => {
  jpeg = await sharp({ create: { width: 64, height: 48, channels: 3, background: "#e8520a" } })
    .jpeg()
    .toBuffer();
});

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) =>
      String(input) === IMAGE_URL
        ? new Response(new Uint8Array(jpeg), { headers: { "content-type": "image/jpeg" } })
        : new Response("not found", { status: 404 }),
    ),
  );
  const item = { brand: "SpeedyBee", model: "Master 5 V2", description: null, imageUrl: IMAGE_URL };
  shares.loadComponentShare.mockResolvedValue(item);
  shares.loadStackShare.mockResolvedValue(item);
  shares.loadCommunityPostShare.mockResolvedValue({
    title: "First drone build",
    story: null,
    authorUsername: "pilote",
    photoUrl: IMAGE_URL,
  });
  shares.loadSharedBuildShare.mockResolvedValue({
    name: "First drone build",
    description: null,
    authorUsername: null,
    photoUrl: IMAGE_URL,
  });
});

async function expectPng(response: Response) {
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/png");
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
  const metadata = await sharp(Buffer.from(bytes)).metadata();
  expect(metadata).toMatchObject({ format: "png", width: 1200, height: 630 });
}

describe("opengraph-image routes", () => {
  it.each([
    ["accueil", () => import("../[locale]/opengraph-image"), { locale: "fr" }],
    ["post communautaire", () => import("../[locale]/community/[postId]/opengraph-image"), { locale: "fr", postId: "p" }],
    ["build partagé", () => import("../[locale]/build/[buildId]/opengraph-image"), { locale: "fr", buildId: "b" }],
    [
      "build de référence",
      () => import("../[locale]/builds/[slug]/opengraph-image"),
      { locale: "fr", slug: "drone-fpv-5-pouces-freestyle-analogique-budget" },
    ],
    [
      "guide",
      () => import("../[locale]/guides/[slug]/opengraph-image"),
      { locale: "en", slug: "fpv-antenna-connector-mmcx-sma-ufl" },
    ],
    [
      "fiche composant",
      () => import("../[locale]/builder/components/[category]/[slug]/opengraph-image"),
      { locale: "fr", category: "frame", slug: "speedybee-master-5-v2" },
    ],
    [
      "fiche stack",
      () => import("../[locale]/builder/components/fc-esc-stack/[slug]/opengraph-image"),
      { locale: "fr", slug: "speedybee-f405-v4-bls-55a-stack" },
    ],
  ] as const)("%s : 200, un vrai PNG 1200×630", async (_label, load, params) => {
    const route = (await load()) as {
      default: (input: { params: Promise<Record<string, string>> }) => Promise<Response>;
    };
    await expectPng(await route.default({ params: Promise.resolve(params) }));
  }, 30_000);

  it("une image distante qui n'est pas JPEG/PNG/WebP est ignorée, la carte est rendue sans elle", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', {
          headers: { "content-type": "image/png" },
        }),
      ),
    );
    const route = await import("../[locale]/builder/components/[category]/[slug]/opengraph-image");
    await expectPng(
      await route.default({
        params: Promise.resolve({ locale: "fr", category: "frame", slug: "speedybee-master-5-v2" }),
      }),
    );
  }, 30_000);
});
