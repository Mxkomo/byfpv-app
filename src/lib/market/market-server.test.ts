import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

import { cookies } from "next/headers";
import {
  getActiveMarketCountryCode,
  getReviewMarketCountryCode,
} from "./market-server";

function mockMarketCookie(value: string | undefined) {
  vi.mocked(cookies).mockResolvedValue({
    get: (name: string) =>
      name === "byfpv_market" && value !== undefined ? { value } : undefined,
  } as never);
}

describe("getActiveMarketCountryCode", () => {
  it("reste sur FR même avec un cookie byfpv_market pointant ailleurs", async () => {
    mockMarketCookie("DE");

    expect(await getActiveMarketCountryCode()).toBe("FR");
  });

  it("renvoie FR sans cookie", async () => {
    mockMarketCookie(undefined);

    expect(await getActiveMarketCountryCode()).toBe("FR");
  });

  it("ne lit jamais les cookies", async () => {
    mockMarketCookie("PL");

    await getActiveMarketCountryCode();

    expect(vi.mocked(cookies)).not.toHaveBeenCalled();
  });
});

describe("getReviewMarketCountryCode", () => {
  it("lit le marché depuis le cookie byfpv_market", async () => {
    mockMarketCookie("DE");

    expect(await getReviewMarketCountryCode()).toBe("DE");
  });

  it("retombe sur FR quand le cookie est absent", async () => {
    mockMarketCookie(undefined);

    expect(await getReviewMarketCountryCode()).toBe("FR");
  });

  it("retombe sur FR quand le cookie contient une valeur invalide", async () => {
    mockMarketCookie("US");

    expect(await getReviewMarketCountryCode()).toBe("FR");
  });

  it("lit un marché non proposé publiquement mais toujours supporté (PL)", async () => {
    mockMarketCookie("PL");

    expect(await getReviewMarketCountryCode()).toBe("PL");
  });
});
