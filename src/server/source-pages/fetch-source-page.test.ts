import { describe, expect, it } from "vitest";
import { createSourcePageFetcher, SOURCE_PAGE_USER_AGENT, type SourcePageFetcherDeps } from "./fetch-source-page";

function fakeWeb(pages: Record<string, { status: number; body: string }>) {
  let clock = 1_000_000;
  const calls: Array<{ url: string; at: number; userAgent: string }> = [];
  const sleeps: number[] = [];
  const deps: SourcePageFetcherDeps = {
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
      clock += ms;
    },
    fetch: async (url, init) => {
      calls.push({ url, at: clock, userAgent: init.headers["user-agent"]! });
      const page = pages[url] ?? { status: 404, body: "" };
      const bytes = new TextEncoder().encode(page.body);
      return { status: page.status, headers: { get: () => "text/html; charset=utf-8" }, arrayBuffer: async () => bytes.buffer };
    },
  };
  return { deps, calls, sleeps };
}

const shopifyProduct = {
  product: {
    title: "HAMO HOBBY 2207",
    body_html: "<p>Shaft diameter: 5mm</p>",
    vendor: "Hamo",
    options: [{ name: "KV", values: ["1750kv", "1950kv"] }],
    variants: [],
  },
};

describe("fetchSourcePage", () => {
  it("reads robots.txt first, waits 10 s between requests to the same host, and uses the Shopify JSON", async () => {
    const web = fakeWeb({
      "https://shop.example/robots.txt": { status: 200, body: "User-agent: *\nDisallow: /cart" },
      "https://shop.example/products/hamo-2207.json": { status: 200, body: JSON.stringify(shopifyProduct) },
    });
    const page = await createSourcePageFetcher(web.deps)("https://shop.example/products/hamo-2207?variant=1#specs");

    expect(web.calls.map((call) => call.url)).toEqual([
      "https://shop.example/robots.txt",
      "https://shop.example/products/hamo-2207.json",
    ]);
    expect(web.calls[1]!.at - web.calls[0]!.at).toBe(10_000);
    expect(web.calls.every((call) => call.userAgent === SOURCE_PAGE_USER_AGENT)).toBe(true);
    expect(page).toMatchObject({
      url: "https://shop.example/products/hamo-2207?variant=1",
      kind: "shopify",
      httpStatus: 200,
      text: "HAMO HOBBY 2207\nShaft diameter: 5mm\nOption KV: 1750kv | 1950kv",
    });
    expect(page.textSha256).toHaveLength(64);
  });

  it("honours a longer Crawl-delay", async () => {
    const web = fakeWeb({
      "https://slow.example/robots.txt": { status: 200, body: "User-agent: *\nCrawl-delay: 30" },
      "https://slow.example/specs": { status: 200, body: "<main><p>Weight: 30g</p></main>" },
    });
    await createSourcePageFetcher(web.deps)("https://slow.example/specs");
    expect(web.sleeps).toEqual([30_000]);
  });

  it("refuses a page disallowed by robots.txt without requesting it", async () => {
    const web = fakeWeb({ "https://shop.example/robots.txt": { status: 200, body: "User-agent: *\nDisallow: /products/" } });
    await expect(createSourcePageFetcher(web.deps)("https://shop.example/products/x")).rejects.toMatchObject({ code: "robots-disallowed" });
    expect(web.calls).toHaveLength(1);
  });

  it("treats a 5xx robots.txt as a full disallow", async () => {
    const web = fakeWeb({ "https://down.example/robots.txt": { status: 503, body: "" } });
    await expect(createSourcePageFetcher(web.deps)("https://down.example/a")).rejects.toMatchObject({ code: "robots-disallowed" });
  });

  it("stops contacting a host after a 403", async () => {
    const web = fakeWeb({
      "https://shy.example/robots.txt": { status: 404, body: "" },
      "https://shy.example/a": { status: 403, body: "" },
    });
    const fetchSourcePage = createSourcePageFetcher(web.deps);
    await expect(fetchSourcePage("https://shy.example/a")).rejects.toMatchObject({ code: "refused" });
    await expect(fetchSourcePage("https://shy.example/b")).rejects.toMatchObject({ code: "refused" });
    expect(web.calls).toHaveLength(2);
  });

  it("rejects a non-public URL and a page without text", async () => {
    const web = fakeWeb({
      "https://empty.example/robots.txt": { status: 404, body: "" },
      "https://empty.example/a": { status: 200, body: "<main><img src=specs.jpg></main>" },
    });
    const fetchSourcePage = createSourcePageFetcher(web.deps);
    for (const url of ["file:///etc/passwd", "http://localhost:3000/review", "http://192.168.1.1/", "http://[::1]/"]) {
      await expect(fetchSourcePage(url)).rejects.toMatchObject({ code: "invalid-url" });
    }
    await expect(fetchSourcePage("https://empty.example/a")).rejects.toMatchObject({ code: "empty-text" });
  });
});
