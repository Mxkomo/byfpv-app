import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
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

import { createClient } from "@/lib/supabase/server";
import {
  loadCloudSavedBuilds,
  shareSavedBuilderConfiguration,
} from "./cloud-saved-builds-actions";

describe("loadCloudSavedBuilds", () => {
  it("returns an empty list when no user is authenticated", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
    } as never);

    expect(await loadCloudSavedBuilds()).toEqual([]);
  });

  it("maps rows for the authenticated user into saved-build records", async () => {
    const selectQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({
        data: [
          {
            build_id: "build-1",
            name: "Mon build",
            selection: { frameId: "frame-1" },
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-02T00:00:00.000Z",
          },
        ],
        error: null,
      }),
    };

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn().mockReturnValue(selectQuery),
    } as never);

    const result = await loadCloudSavedBuilds();

    expect(result).toEqual([
      {
        id: "build-1",
        name: "Mon build",
        selection: { frameId: "frame-1" },
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
      },
    ]);
    expect(selectQuery.eq).toHaveBeenCalledWith("user_id", "user-1");
  });

  it("returns an empty list when the query fails", async () => {
    const selectQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi
        .fn()
        .mockResolvedValue({ data: null, error: new Error("boom") }),
    };

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn().mockReturnValue(selectQuery),
    } as never);

    expect(await loadCloudSavedBuilds()).toEqual([]);
  });
});

describe("shareSavedBuilderConfiguration", () => {
  const build = { id: "build-1", name: "Mon build", selection: { frameId: "frame-1" } };

  it("refuses to share when no user is authenticated", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
    } as never);

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour partager cette configuration.",
    });
  });

  function mockSupabaseForShare({
    userId = "user-1",
    existingBuilds,
    existingBuildsError = null,
    upsertError = null,
  }: {
    userId?: string;
    existingBuilds: { build_id: string }[];
    existingBuildsError?: unknown;
    upsertError?: unknown;
  }) {
    const upsert = vi.fn().mockResolvedValue({ error: upsertError });
    const eq = vi
      .fn()
      .mockResolvedValue({ data: existingBuilds, error: existingBuildsError });
    const select = vi.fn().mockReturnValue({ eq });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockReturnValue({ select, upsert }),
    } as never);

    return { upsert, select, eq };
  }

  it("upserts the build as public for the authenticated user", async () => {
    const { upsert } = mockSupabaseForShare({ existingBuilds: [] });

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({ ok: true });
    expect(upsert).toHaveBeenCalledWith(
      {
        user_id: "user-1",
        build_id: "build-1",
        name: "Mon build",
        selection: { frameId: "frame-1" },
        is_public: true,
      },
      { onConflict: "user_id,build_id" },
    );
  });

  it("returns an error when the upsert fails", async () => {
    mockSupabaseForShare({
      existingBuilds: [],
      upsertError: new Error("boom"),
    });

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({
      ok: false,
      error: "Échec du partage de la configuration.",
    });
  });

  it("returns an error when the existing-builds lookup fails", async () => {
    mockSupabaseForShare({
      existingBuilds: [],
      existingBuildsError: new Error("boom"),
    });

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({
      ok: false,
      error: "Échec du partage de la configuration.",
    });
  });

  it("allows updating an already-saved build even once the limit is reached", async () => {
    const existingBuilds = Array.from({ length: 30 }, (_, index) => ({
      build_id: index === 0 ? build.id : `build-${index}`,
    }));
    const { upsert } = mockSupabaseForShare({ existingBuilds });

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({ ok: true });
    expect(upsert).toHaveBeenCalled();
  });

  it("refuses a new build once the user already has 30 saved builds", async () => {
    const existingBuilds = Array.from({ length: 30 }, (_, index) => ({
      build_id: `other-build-${index}`,
    }));
    const { upsert } = mockSupabaseForShare({ existingBuilds });

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({
      ok: false,
      error:
        "La limite de 30 configurations sauvegardées dans le cloud est atteinte.",
    });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("falls back to the limit message when the database trigger rejects the insert", async () => {
    mockSupabaseForShare({
      existingBuilds: [],
      upsertError: { code: "23514", message: "check_violation" },
    });

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({
      ok: false,
      error:
        "La limite de 30 configurations sauvegardées dans le cloud est atteinte.",
    });
  });

  it("rate-limits repeated calls from the same authenticated user beyond 60 per minute", async () => {
    const userId = "user-rate-limit-target";
    const { upsert } = mockSupabaseForShare({ userId, existingBuilds: [] });

    for (let i = 0; i < 60; i += 1) {
      const result = await shareSavedBuilderConfiguration(build);
      expect(result).toEqual({ ok: true });
    }

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({
      ok: false,
      error:
        "Trop de sauvegardes en peu de temps : réessaie dans une minute.",
    });
    expect(upsert).toHaveBeenCalledTimes(60);
  });

  it("does not rate-limit a different user even after another user is limited", async () => {
    const limitedUserId = "user-rate-limit-other";
    mockSupabaseForShare({ userId: limitedUserId, existingBuilds: [] });
    for (let i = 0; i < 60; i += 1) {
      await shareSavedBuilderConfiguration(build);
    }
    expect((await shareSavedBuilderConfiguration(build)).ok).toBe(false);

    mockSupabaseForShare({ userId: "user-not-limited", existingBuilds: [] });
    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({ ok: true });
  });
});
