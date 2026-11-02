import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", async () => {
  const messages = (await import("../../../../../messages/en.json")).default as Record<string, unknown>;
  const resolve = (path: string) =>
    path.split(".").reduce<unknown>((value, part) => (value as Record<string, unknown> | undefined)?.[part], messages);
  return {
    getLocale: async () => "en",
    getTranslations: async (namespace: string) => (key: string, params?: Record<string, string>) =>
      Object.entries(params ?? {}).reduce((text, [name, value]) => text.replace(`{${name}}`, value), String(resolve(`${namespace}.${key}`))),
  };
});
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/market/market-server", () => ({ getActiveMarketCountryCode: vi.fn() }));
vi.mock("@/server/builder-public-market-offers", () => ({ loadBestMarketOffersSafely: vi.fn() }));

const { generateMetadata, generateStaticParams } = await import("./page");

describe("métadonnées d'une page de catégorie du catalogue", () => {
  it("titre et description par catégorie ; canonique sans filtre, hreflang FR / EN / x-default", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ category: "video-antenna" }) });

    expect(metadata.title).toBe("Video Antennas for FPV drones — ByFPV catalog");
    expect(metadata.description).toContain("Video antennas list their frequency band");
    expect(metadata.alternates).toEqual({
      canonical: "/en/components/video-antenna",
      languages: { fr: "/components/video-antenna", en: "/en/components/video-antenna", "x-default": "/components/video-antenna" },
    });
  });

  it("une page par catégorie du catalogue, rien pour une catégorie inconnue", async () => {
    expect(generateStaticParams()).toHaveLength(14);
    expect(await generateMetadata({ params: Promise.resolve({ category: "nope" }) })).toEqual({});
  });
});
