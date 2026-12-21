import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  areAffiliateRedirectsEnabled,
  installAliExpressFetchGuard,
  isAliExpressShopperUrl,
} from "./affiliate-link-guard";

const ROOT = path.resolve(__dirname, "../..");

describe("isAliExpressShopperUrl", () => {
  it("reconnaît les liens affiliés et les pages produit", () => {
    for (const url of [
      "https://s.click.aliexpress.com/e/_oDeAbCd",
      "https://fr.aliexpress.com/item/1005006201205529.html",
      "https://www.aliexpress.com/item/1005006201205529.html",
      "https://m.aliexpress.com/item/1.html",
      "https://aliexpress.com/",
      "https://star.aliexpress.com/share/share.htm",
      "https://www.aliexpress.us/item/1.html",
      "https://aliexpress.ru/item/1.html",
    ]) {
      expect(isAliExpressShopperUrl(url), url).toBe(true);
    }
  });

  it("laisse passer l'API affiliée, les images et les hôtes qui ne sont pas AliExpress", () => {
    for (const url of [
      "https://api-sg.aliexpress.com/sync",
      "https://ae-pic-a1.aliexpress-media.com/kf/a.jpg",
      "https://aliexpress.com.evil.example/x",
      "https://www.notaliexpress.com/",
      "https://affiliate.example.test/offer",
      "pas une url",
    ]) {
      expect(isAliExpressShopperUrl(url), url).toBe(false);
    }
  });
});

describe("areAffiliateRedirectsEnabled", () => {
  it("redirige vers le marchand en production uniquement", () => {
    expect(areAffiliateRedirectsEnabled({ NODE_ENV: "production" })).toBe(true);
    expect(areAffiliateRedirectsEnabled({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(true);
    expect(areAffiliateRedirectsEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(false);
    expect(areAffiliateRedirectsEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(areAffiliateRedirectsEnabled({ NODE_ENV: "test" })).toBe(false);
    expect(areAffiliateRedirectsEnabled({})).toBe(false);
  });

  it("BYFPV_AFFILIATE_REDIRECTS force dans les deux sens", () => {
    expect(areAffiliateRedirectsEnabled({ NODE_ENV: "production", BYFPV_AFFILIATE_REDIRECTS: "off" })).toBe(false);
    expect(areAffiliateRedirectsEnabled({ NODE_ENV: "development", BYFPV_AFFILIATE_REDIRECTS: "on" })).toBe(true);
  });

  it("est désactivé pendant les tests", () => {
    expect(areAffiliateRedirectsEnabled()).toBe(false);
  });
});

describe("garde-fou fetch des tests", () => {
  it("est installé : un test ne peut pas suivre un lien AliExpress réel", async () => {
    await expect(fetch("https://s.click.aliexpress.com/e/_oDeAbCd")).rejects.toThrow("Garde-fou affilié");
    await expect(fetch(new URL("https://fr.aliexpress.com/item/1.html"))).rejects.toThrow("Garde-fou affilié");
    await expect(
      fetch(new Request("https://www.aliexpress.com/item/1.html")),
    ).rejects.toThrow("Garde-fou affilié");
  });

  it("laisse passer les autres requêtes", async () => {
    const network = vi.fn(async () => new Response("ok"));
    const target = { fetch: network } as unknown as typeof globalThis;
    installAliExpressFetchGuard(target);
    await target.fetch("https://api-sg.aliexpress.com/sync");
    await expect(target.fetch("https://s.click.aliexpress.com/e/x")).rejects.toThrow();
    expect(network).toHaveBeenCalledTimes(1);
    expect(network).toHaveBeenCalledWith("https://api-sg.aliexpress.com/sync", undefined);
  });

  it("est chargé par chaque configuration Vitest du dépôt", () => {
    const configs = [
      ...readdirSync(ROOT).filter((name) => /^vitest(\..+)?\.config\.ts$/.test(name)),
      ...readdirSync(path.join(ROOT, "config/vitest"))
        .filter((name) => name.endsWith(".config.ts"))
        .map((name) => path.join("config/vitest", name)),
    ];
    expect(configs.length).toBeGreaterThan(1);
    for (const name of configs) {
      expect(readFileSync(path.join(ROOT, name), "utf8"), name).toContain(
        "./config/vitest/setup.affiliate-guard.ts",
      );
    }
  });
});
