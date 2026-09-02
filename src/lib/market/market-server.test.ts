import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

import { cookies } from "next/headers";
import { getActiveMarketCountryCode } from "./market-server";

function mockMarketCookie(value: string | undefined) {
  vi.mocked(cookies).mockResolvedValue({
    get: (name: string) =>
      name === "byfpv_market" && value !== undefined ? { value } : undefined,
  } as never);
}

describe("getActiveMarketCountryCode", () => {
  it("lit le marché depuis le cookie byfpv_market", async () => {
    mockMarketCookie("DE");

    expect(await getActiveMarketCountryCode()).toBe("DE");
  });

  it("retombe sur FR quand le cookie est absent", async () => {
    mockMarketCookie(undefined);

    expect(await getActiveMarketCountryCode()).toBe("FR");
  });

  it("retombe sur FR quand le cookie contient une valeur invalide", async () => {
    mockMarketCookie("US");

    expect(await getActiveMarketCountryCode()).toBe("FR");
  });

  it("lit un marché non proposé publiquement mais toujours supporté (PL)", async () => {
    mockMarketCookie("PL");

    expect(await getActiveMarketCountryCode()).toBe("PL");
  });
});
