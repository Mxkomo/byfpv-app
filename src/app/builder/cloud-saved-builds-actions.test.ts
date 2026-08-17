import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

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

  it("upserts the build as public for the authenticated user", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn().mockReturnValue({ upsert }),
    } as never);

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
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn().mockReturnValue({
        upsert: vi.fn().mockResolvedValue({ error: new Error("boom") }),
      }),
    } as never);

    const result = await shareSavedBuilderConfiguration(build);

    expect(result).toEqual({
      ok: false,
      error: "Échec du partage de la configuration.",
    });
  });
});
