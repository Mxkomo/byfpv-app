import { beforeEach, describe, expect, it, vi } from "vitest";

const { loadSharedBuildShare } = vi.hoisted(() => ({
  loadSharedBuildShare: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/app/share-card/share-card-data", () => ({ loadSharedBuildShare }));
vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn(
    async ({ locale, namespace }: { locale: string; namespace: string }) =>
      (key: string) =>
        namespace === "SiteMeta" && key === "ogLocale"
          ? locale === "en"
            ? "en_US"
            : "fr_FR"
          : `${locale}:${namespace}.${key}`,
  ),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { generateMetadata } from "./page";

beforeEach(() => {
  loadSharedBuildShare.mockReset().mockResolvedValue({
    name: "First drone build",
    description: null,
    authorUsername: "pilot",
    photoUrl: null,
  });
});

describe("shared build metadata", () => {
  it("gives the English page its own canonical, hreflang and Open Graph URL", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en", buildId: "abc123" }),
    });

    expect(metadata.alternates).toEqual({
      canonical: "/en/build/abc123",
      languages: {
        fr: "/build/abc123",
        en: "/en/build/abc123",
        "x-default": "/build/abc123",
      },
    });
    expect(metadata.openGraph).toMatchObject({
      url: "/en/build/abc123",
      locale: "en_US",
      description: "en:ShareCard.buildDescriptionFallback",
    });
    expect(metadata.title).toBe(
      "First drone build — en:ShareCard.buildTitleSuffix | ByFPV",
    );
  });

  it("keeps the unprefixed French URL (and every link already shared) canonical in French", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "fr", buildId: "abc123" }),
    });

    expect(metadata.alternates?.canonical).toBe("/build/abc123");
    expect(metadata.openGraph).toMatchObject({
      url: "/build/abc123",
      locale: "fr_FR",
    });
  });
});
