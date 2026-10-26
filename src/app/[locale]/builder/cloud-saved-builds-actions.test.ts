import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("../../../server/images/reencode-user-photo", () => ({
  reencodeUserPhoto: vi.fn(),
}));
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
import { reencodeUserPhoto } from "../../../server/images/reencode-user-photo";
import {
  loadCloudSavedBuilds,
  shareSavedBuilderConfiguration,
  updateBuildDescription,
  uploadBuildPhoto,
} from "./cloud-saved-builds-actions";

function makePhotoFile({
  type = "image/png",
  size = 1024,
  name = "photo.png",
}: { type?: string; size?: number; name?: string } = {}) {
  return new File([new Uint8Array(size)], name, { type });
}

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
            description: "Un super build freestyle",
            photo_url: "https://example.test/build-1.png",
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
        description: "Un super build freestyle",
        photoUrl: "https://example.test/build-1.png",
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

const REENCODED_PHOTO = {
  data: Buffer.from("reencoded-webp"),
  contentType: "image/webp" as const,
  extension: "webp" as const,
};

describe("uploadBuildPhoto", () => {
  beforeEach(() => {
    vi.mocked(reencodeUserPhoto).mockResolvedValue({
      ok: true,
      photo: REENCODED_PHOTO,
    });
  });

  function mockSupabaseForUpload({
    userId = "user-1",
    existingBuild,
    existingBuildError = null,
    uploadError = null,
    updateError = null,
    publicUrl = "https://example.test/storage/v1/object/public/build-photos/user-1/build-1.png",
  }: {
    userId?: string;
    existingBuild: { photo_url: string | null } | null;
    existingBuildError?: unknown;
    uploadError?: unknown;
    updateError?: unknown;
    publicUrl?: string;
  }) {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: existingBuild, error: existingBuildError });
    const selectEq2 = vi.fn().mockReturnValue({ maybeSingle });
    const selectEq1 = vi.fn().mockReturnValue({ eq: selectEq2 });
    const select = vi.fn().mockReturnValue({ eq: selectEq1 });

    const updateEq2 = vi.fn().mockResolvedValue({ error: updateError });
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
    const update = vi.fn().mockReturnValue({ eq: updateEq1 });

    const upload = vi.fn().mockResolvedValue({ error: uploadError });
    const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl } });
    const remove = vi.fn().mockResolvedValue({ error: null });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockReturnValue({ select, update }),
      storage: {
        from: vi.fn().mockReturnValue({ upload, getPublicUrl, remove }),
      },
    } as never);

    return { select, selectEq1, selectEq2, update, updateEq1, updateEq2, upload, getPublicUrl, remove };
  }

  it("refuses to upload when no user is authenticated", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);

    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour partager cette configuration.",
    });
  });

  it("rejects when no file is provided", async () => {
    mockSupabaseForUpload({ existingBuild: { photo_url: null } });

    const result = await uploadBuildPhoto("build-1", new FormData());

    expect(result).toEqual({ ok: false, error: "Choisis une image." });
  });

  it("rejects unsupported file formats", async () => {
    mockSupabaseForUpload({ existingBuild: { photo_url: null } });
    const formData = new FormData();
    formData.set("photo", makePhotoFile({ type: "image/gif", name: "photo.gif" }));

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({
      ok: false,
      error: "Format d'image non supporté (jpg, png ou webp uniquement).",
    });
  });

  it("rejects files over the 5 MB limit", async () => {
    mockSupabaseForUpload({ existingBuild: { photo_url: null } });
    const formData = new FormData();
    formData.set("photo", makePhotoFile({ size: 5 * 1024 * 1024 + 1 }));

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({
      ok: false,
      error: "L'image dépasse la taille maximale de 5 Mo.",
    });
  });

  it("returns buildNotFound when the build doesn't belong to the user", async () => {
    mockSupabaseForUpload({ existingBuild: null });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({ ok: false, error: "Configuration introuvable." });
  });

  it("rejects a file whose content is not a real image, without uploading it", async () => {
    const { upload } = mockSupabaseForUpload({ existingBuild: { photo_url: null } });
    vi.mocked(reencodeUserPhoto).mockResolvedValueOnce({
      ok: false,
      reason: "not-an-image",
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({
      ok: false,
      error: "Format d'image non supporté (jpg, png ou webp uniquement).",
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it("refuses an SVG renamed photo.png and declared image/png — checked by its bytes, never decoded", async () => {
    // Own user: the upload rate limit (10/min/user) is shared across tests.
    const { upload } = mockSupabaseForUpload({
      userId: "user-svg-renamed",
      existingBuild: { photo_url: null },
    });
    // The real check, not the mock: the first bytes decide, never the name
    // or the declared type (sharp would decode an SVG buffer — next/og needs it).
    const actual = await vi.importActual<
      typeof import("../../../server/images/reencode-user-photo")
    >("../../../server/images/reencode-user-photo");
    vi.mocked(reencodeUserPhoto).mockImplementationOnce(actual.reencodeUserPhoto);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>';
    const formData = new FormData();
    formData.set("photo", new File([svg], "photo.png", { type: "image/png" }));

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({
      ok: false,
      error: "Format d'image non supporté (jpg, png ou webp uniquement).",
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it("uploads the re-encoded WebP to {user_id}/{build_id}.webp and updates photo_url on success", async () => {
    const { upload, update, updateEq1, updateEq2 } = mockSupabaseForUpload({
      existingBuild: { photo_url: null },
      publicUrl:
        "https://example.test/storage/v1/object/public/build-photos/user-1/build-1.webp",
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({
      ok: true,
      photoUrl:
        "https://example.test/storage/v1/object/public/build-photos/user-1/build-1.webp",
    });
    expect(upload).toHaveBeenCalledWith(
      "user-1/build-1.webp",
      REENCODED_PHOTO.data,
      { contentType: "image/webp", upsert: true },
    );
    expect(update).toHaveBeenCalledWith({
      photo_url:
        "https://example.test/storage/v1/object/public/build-photos/user-1/build-1.webp",
    });
    expect(updateEq1).toHaveBeenCalledWith("user_id", "user-1");
    expect(updateEq2).toHaveBeenCalledWith("build_id", "build-1");
  });

  it("removes the previous photo when the format changes", async () => {
    const { remove } = mockSupabaseForUpload({
      existingBuild: {
        photo_url:
          "https://example.test/storage/v1/object/public/build-photos/user-1/build-1.jpg",
      },
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile({ type: "image/png", name: "photo.png" }));

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result.ok).toBe(true);
    expect(remove).toHaveBeenCalledWith(["user-1/build-1.jpg"]);
  });

  it("does not attempt to remove anything when the stored photo is already the re-encoded WebP", async () => {
    const { remove } = mockSupabaseForUpload({
      existingBuild: {
        photo_url:
          "https://example.test/storage/v1/object/public/build-photos/user-1/build-1.webp",
      },
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile({ type: "image/png", name: "photo.png" }));

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result.ok).toBe(true);
    expect(remove).not.toHaveBeenCalled();
  });

  it("returns photoUploadFailed when the storage upload errors", async () => {
    mockSupabaseForUpload({
      existingBuild: { photo_url: null },
      uploadError: new Error("boom"),
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({ ok: false, error: "Échec de l'envoi de la photo." });
  });

  it("returns photoUploadFailed when the photo_url update errors", async () => {
    mockSupabaseForUpload({
      existingBuild: { photo_url: null },
      updateError: new Error("boom"),
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({ ok: false, error: "Échec de l'envoi de la photo." });
  });

  it("rate-limits repeated uploads from the same authenticated user beyond 10 per minute", async () => {
    const userId = "user-photo-rate-limit-target";
    mockSupabaseForUpload({ userId, existingBuild: { photo_url: null } });

    for (let i = 0; i < 10; i += 1) {
      const formData = new FormData();
      formData.set("photo", makePhotoFile());
      const result = await uploadBuildPhoto("build-1", formData);
      expect(result.ok).toBe(true);
    }

    const formData = new FormData();
    formData.set("photo", makePhotoFile());
    const result = await uploadBuildPhoto("build-1", formData);

    expect(result).toEqual({
      ok: false,
      error: "Trop de sauvegardes en peu de temps : réessaie dans une minute.",
    });
  });
});

describe("updateBuildDescription", () => {
  function mockSupabaseForUpdateDescription({
    userId = "user-1",
    updatedRows,
    error = null,
  }: {
    userId?: string;
    updatedRows: { build_id: string }[] | null;
    error?: unknown;
  }) {
    const select = vi.fn().mockResolvedValue({ data: updatedRows, error });
    const eq2 = vi.fn().mockReturnValue({ select });
    const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
    const update = vi.fn().mockReturnValue({ eq: eq1 });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockReturnValue({ update }),
    } as never);

    return { update, eq1, eq2, select };
  }

  it("refuses to update when no user is authenticated", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);

    const result = await updateBuildDescription("build-1", "Hello");

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour partager cette configuration.",
    });
  });

  it("trims the description before saving", async () => {
    const { update } = mockSupabaseForUpdateDescription({
      updatedRows: [{ build_id: "build-1" }],
    });

    const result = await updateBuildDescription(
      "build-1",
      "  Un super build freestyle  ",
    );

    expect(result).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({
      description: "Un super build freestyle",
    });
  });

  it("stores null when the trimmed description is empty", async () => {
    const { update } = mockSupabaseForUpdateDescription({
      updatedRows: [{ build_id: "build-1" }],
    });

    const result = await updateBuildDescription("build-1", "   ");

    expect(result).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({ description: null });
  });

  it("rejects a description over 1000 characters without querying the database", async () => {
    const { update } = mockSupabaseForUpdateDescription({
      updatedRows: [{ build_id: "build-1" }],
    });

    const result = await updateBuildDescription("build-1", "a".repeat(1001));

    expect(result).toEqual({
      ok: false,
      error: "La description doit contenir au maximum 1000 caractères.",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("accepts a description of exactly 1000 characters", async () => {
    const { update } = mockSupabaseForUpdateDescription({
      updatedRows: [{ build_id: "build-1" }],
    });

    const result = await updateBuildDescription("build-1", "a".repeat(1000));

    expect(result).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({ description: "a".repeat(1000) });
  });

  it("returns buildNotFound when no row matches the user/build", async () => {
    mockSupabaseForUpdateDescription({ updatedRows: [] });

    const result = await updateBuildDescription("build-1", "Hello");

    expect(result).toEqual({ ok: false, error: "Configuration introuvable." });
  });

  it("returns descriptionUpdateFailed when the update errors", async () => {
    mockSupabaseForUpdateDescription({
      updatedRows: null,
      error: new Error("boom"),
    });

    const result = await updateBuildDescription("build-1", "Hello");

    expect(result).toEqual({
      ok: false,
      error: "Échec de l'enregistrement de la description.",
    });
  });

  it("rate-limits repeated calls from the same authenticated user beyond 60 per minute", async () => {
    const userId = "user-description-rate-limit-target";
    mockSupabaseForUpdateDescription({
      userId,
      updatedRows: [{ build_id: "build-1" }],
    });

    for (let i = 0; i < 60; i += 1) {
      const result = await updateBuildDescription("build-1", "Hello");
      expect(result.ok).toBe(true);
    }

    const result = await updateBuildDescription("build-1", "Hello");

    expect(result).toEqual({
      ok: false,
      error: "Trop de sauvegardes en peu de temps : réessaie dans une minute.",
    });
  });
});
