import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("next-intl/server", async () => {
  const messages = (
    await import("../../../../messages/fr.json")
  ).default as Record<string, unknown>;

  function resolve(path: string) {
    return path
      .split(".")
      .reduce<unknown>(
        (acc, part) =>
          acc && typeof acc === "object"
            ? (acc as Record<string, unknown>)[part]
            : undefined,
        messages,
      );
  }

  return {
    getLocale: vi.fn().mockResolvedValue("fr"),
    getTranslations: (namespace?: string) =>
      Promise.resolve((key: string, params?: Record<string, unknown>) => {
        const value = resolve(namespace ? `${namespace}.${key}` : key);

        if (typeof value !== "string") {
          return key;
        }

        return params
          ? Object.entries(params).reduce(
              (text, [paramKey, paramValue]) =>
                text.replaceAll(`{${paramKey}}`, String(paramValue)),
              value,
            )
          : value;
      }),
  };
});
vi.mock("../../../i18n/navigation", () => ({ redirect: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { completeUserProfile } from "./actions";

function mockRequestIp(ip: string) {
  vi.mocked(headers).mockResolvedValue({
    get: (name: string) => (name === "x-forwarded-for" ? ip : null),
  } as never);
}

function mockSupabaseForProfile({
  user = { id: "user-1" } as { id: string } | null,
  updateError = null as unknown,
} = {}) {
  const eq = vi.fn().mockResolvedValue({ error: updateError });
  const update = vi.fn().mockReturnValue({ eq });

  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user } }) },
    from: vi.fn().mockReturnValue({ update }),
  } as never);

  return { update, eq };
}

describe("completeUserProfile", () => {
  const input = {
    username: "pilote",
    flyingStyle: "freestyle",
    countryCode: "FR",
  };

  it("updates the profile for the authenticated user", async () => {
    mockRequestIp("203.0.113.10");
    const { update, eq } = mockSupabaseForProfile();

    const result = await completeUserProfile(input);

    expect(result).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({
      username: "pilote",
      flying_style: "freestyle",
      country_code: "FR",
    });
    expect(eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("refuses when no user is authenticated", async () => {
    mockRequestIp("203.0.113.11");
    mockSupabaseForProfile({ user: null });

    const result = await completeUserProfile(input);

    expect(result.ok).toBe(false);
  });

  it("returns an error when the update fails", async () => {
    mockRequestIp("203.0.113.12");
    mockSupabaseForProfile({ updateError: new Error("boom") });

    const result = await completeUserProfile(input);

    expect(result).toEqual({
      ok: false,
      error: "Impossible d’enregistrer le profil.",
    });
  });

  it("refuses a username with disallowed characters without querying the database", async () => {
    mockRequestIp("203.0.113.99");
    const { update } = mockSupabaseForProfile();

    const result = await completeUserProfile({ ...input, username: "pilote fpv" });

    expect(result).toEqual({
      ok: false,
      error:
        "Le pseudo ne peut contenir que des lettres, des chiffres et les caractères _ - . (sans espace).",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("rate-limits repeated calls from the same IP beyond 10 per minute", async () => {
    const ip = "203.0.113.13";
    mockRequestIp(ip);
    mockSupabaseForProfile();

    for (let i = 0; i < 10; i += 1) {
      const result = await completeUserProfile(input);
      expect(result).toEqual({ ok: true });
    }

    const result = await completeUserProfile(input);

    expect(result).toEqual({
      ok: false,
      error: "Trop de tentatives : réessaie dans une minute.",
    });
  });

  it("does not rate-limit a different IP even after another IP is limited", async () => {
    mockSupabaseForProfile();
    mockRequestIp("203.0.113.14");
    for (let i = 0; i < 10; i += 1) {
      await completeUserProfile(input);
    }
    expect((await completeUserProfile(input)).ok).toBe(false);

    mockRequestIp("203.0.113.15");
    const result = await completeUserProfile(input);

    expect(result.ok).toBe(true);
  });
});
