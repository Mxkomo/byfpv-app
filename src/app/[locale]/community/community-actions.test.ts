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
import type { BuilderSelectionIds } from "../builder/builder-battery-selection";
import {
  createComment,
  createCommunityPost,
  deleteComment,
  deleteCommunityPost,
  deleteCommunityPostPhoto,
  likePost,
  listOwnCommunityEligibleBuilds,
  unlikePost,
  updateCommunityPost,
  uploadCommunityPostPhoto,
} from "./community-actions";

function makePhotoFile({
  type = "image/png",
  size = 1024,
  name = "photo.png",
}: { type?: string; size?: number; name?: string } = {}) {
  return new File([new Uint8Array(size)], name, { type });
}

const sampleSelection: BuilderSelectionIds = {
  frameId: "frame-1",
  propellerId: "",
  motorId: "",
  batteryId: "",
  fcEscStackId: "",
  escId: "",
  flightControllerId: "",
  radioReceiverId: "",
  videoTransmitterId: "",
  gpsModuleId: "",
  buzzerId: "",
  fpvCameraId: "",
  videoAntennaId: "",
  digitalVtxSystemId: "",
};

const emptySelection: BuilderSelectionIds = {
  frameId: "",
  propellerId: "",
  motorId: "",
  batteryId: "",
  fcEscStackId: "",
  escId: "",
  flightControllerId: "",
  radioReceiverId: "",
  videoTransmitterId: "",
  gpsModuleId: "",
  buzzerId: "",
  fpvCameraId: "",
  videoAntennaId: "",
  digitalVtxSystemId: "",
};

function mockUnauthenticated() {
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
  } as never);
}

describe("listOwnCommunityEligibleBuilds", () => {
  it("returns an empty list when no user is authenticated", async () => {
    mockUnauthenticated();

    expect(await listOwnCommunityEligibleBuilds()).toEqual([]);
  });

  it("returns all of the user's builds (public or not) ordered by the query", async () => {
    const order = vi.fn().mockResolvedValue({
      data: [{ id: "build-uuid-1", name: "Mon build", selection: sampleSelection }],
      error: null,
    });
    const eq1 = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq: eq1 });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn().mockReturnValue({ select }),
    } as never);

    const result = await listOwnCommunityEligibleBuilds();

    expect(result).toEqual([
      { id: "build-uuid-1", name: "Mon build", selection: sampleSelection },
    ]);
    expect(select).toHaveBeenCalledWith("id, name, selection");
    expect(eq1).toHaveBeenCalledWith("user_id", "user-1");
  });

  it("returns an empty list when the query fails", async () => {
    const order = vi
      .fn()
      .mockResolvedValue({ data: null, error: new Error("boom") });
    const eq1 = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ eq: eq1 });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn().mockReturnValue({ select }),
    } as never);

    expect(await listOwnCommunityEligibleBuilds()).toEqual([]);
  });
});

describe("createCommunityPost", () => {
  function mockSupabaseForCreate({
    userId = "user-1",
    ownedBuild,
    ownedBuildError = null,
    insertedPost,
    insertError = null,
  }: {
    userId?: string;
    ownedBuild: { id: string } | null;
    ownedBuildError?: unknown;
    insertedPost?: { id: string } | null;
    insertError?: unknown;
  }) {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: ownedBuild, error: ownedBuildError });
    const buildSelectEq2 = vi.fn().mockReturnValue({ maybeSingle });
    const buildSelectEq1 = vi.fn().mockReturnValue({ eq: buildSelectEq2 });
    const buildSelect = vi.fn().mockReturnValue({ eq: buildSelectEq1 });

    const single = vi
      .fn()
      .mockResolvedValue({ data: insertedPost ?? null, error: insertError });
    const insertSelect = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select: insertSelect });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockImplementation((table: string) =>
        table === "user_saved_builds"
          ? { select: buildSelect }
          : { insert },
      ),
    } as never);

    return { buildSelect, buildSelectEq1, buildSelectEq2, insert, insertSelect, single };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const result = await createCommunityPost(sampleSelection, "Mon titre", null);

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("rejects a title shorter than 3 characters without querying the database", async () => {
    const { buildSelect } = mockSupabaseForCreate({ ownedBuild: { id: "build-1" } });

    const result = await createCommunityPost(sampleSelection, "ab", null);

    expect(result).toEqual({
      ok: false,
      error: "Le titre doit contenir entre 3 et 100 caractères.",
    });
    expect(buildSelect).not.toHaveBeenCalled();
  });

  it("rejects a title longer than 100 characters", async () => {
    mockSupabaseForCreate({ ownedBuild: { id: "build-1" } });

    const result = await createCommunityPost(
      sampleSelection,
      "a".repeat(101),
      null,
    );

    expect(result).toEqual({
      ok: false,
      error: "Le titre doit contenir entre 3 et 100 caractères.",
    });
  });

  it("rejects a story longer than 5000 characters", async () => {
    mockSupabaseForCreate({ ownedBuild: { id: "build-1" } });

    const result = await createCommunityPost(
      sampleSelection,
      "Mon titre",
      "a".repeat(5001),
    );

    expect(result).toEqual({
      ok: false,
      error: "Le récit doit contenir au maximum 5000 caractères.",
    });
  });

  it("rejects an empty selection", async () => {
    const { buildSelect } = mockSupabaseForCreate({ ownedBuild: { id: "build-1" } });

    const result = await createCommunityPost(emptySelection, "Mon titre", null);

    expect(result).toEqual({
      ok: false,
      error: "Choisis au moins un composant pour ta configuration.",
    });
    expect(buildSelect).not.toHaveBeenCalled();
  });

  it("returns buildNotFound when the referenced savedBuildId doesn't belong to the user", async () => {
    mockSupabaseForCreate({ ownedBuild: null });

    const result = await createCommunityPost(
      sampleSelection,
      "Mon titre",
      null,
      "build-1",
    );

    expect(result).toEqual({
      ok: false,
      error: "Configuration introuvable ou vous n'en êtes pas propriétaire.",
    });
  });

  it("creates the post with a copied selection and an informational savedBuildId", async () => {
    const { insert, buildSelect } = mockSupabaseForCreate({
      ownedBuild: { id: "build-1" },
      insertedPost: { id: "post-1" },
    });

    const result = await createCommunityPost(
      sampleSelection,
      "  Mon super build  ",
      "  Un récit  ",
      "build-1",
    );

    expect(result).toEqual({ ok: true, postId: "post-1" });
    expect(buildSelect).toHaveBeenCalled();
    expect(insert).toHaveBeenCalledWith({
      user_id: "user-1",
      saved_build_id: "build-1",
      title: "Mon super build",
      story: "Un récit",
      selection: sampleSelection,
    });
  });

  it("creates a standalone post without any savedBuildId", async () => {
    const { insert, buildSelect } = mockSupabaseForCreate({
      ownedBuild: null,
      insertedPost: { id: "post-1" },
    });

    const result = await createCommunityPost(
      sampleSelection,
      "Mon super build",
      null,
    );

    expect(result).toEqual({ ok: true, postId: "post-1" });
    expect(buildSelect).not.toHaveBeenCalled();
    expect(insert).toHaveBeenCalledWith({
      user_id: "user-1",
      saved_build_id: null,
      title: "Mon super build",
      story: null,
      selection: sampleSelection,
    });
  });

  it("stores a null story when blank", async () => {
    const { insert } = mockSupabaseForCreate({
      ownedBuild: { id: "build-1" },
      insertedPost: { id: "post-1" },
    });

    await createCommunityPost(sampleSelection, "Mon super build", "   ");

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ story: null }),
    );
  });

  it("returns createFailed when the insert errors", async () => {
    mockSupabaseForCreate({
      ownedBuild: { id: "build-1" },
      insertError: new Error("boom"),
    });

    const result = await createCommunityPost(sampleSelection, "Mon titre", null);

    expect(result).toEqual({ ok: false, error: "Échec de la création du post." });
  });

  it("rate-limits repeated calls from the same authenticated user beyond 20 per minute", async () => {
    const userId = "user-create-rate-limit-target";
    mockSupabaseForCreate({
      userId,
      ownedBuild: { id: "build-1" },
      insertedPost: { id: "post-1" },
    });

    for (let i = 0; i < 20; i += 1) {
      const result = await createCommunityPost(sampleSelection, "Mon titre", null);
      expect(result.ok).toBe(true);
    }

    const result = await createCommunityPost(sampleSelection, "Mon titre", null);

    expect(result).toEqual({
      ok: false,
      error: "Trop d'actions en peu de temps : réessaie dans une minute.",
    });
  });
});

describe("updateCommunityPost", () => {
  function mockSupabaseForUpdate({
    userId = "user-1",
    updatedRows,
    error = null,
  }: {
    userId?: string;
    updatedRows: { id: string }[] | null;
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

    return { update, eq1, eq2 };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const result = await updateCommunityPost("post-1", "Nouveau titre", null);

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("updates title and story for the owner", async () => {
    const { update, eq1, eq2 } = mockSupabaseForUpdate({
      updatedRows: [{ id: "post-1" }],
    });

    const result = await updateCommunityPost(
      "post-1",
      "  Nouveau titre  ",
      "  Nouveau récit  ",
    );

    expect(result).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({
      title: "Nouveau titre",
      story: "Nouveau récit",
    });
    expect(eq1).toHaveBeenCalledWith("id", "post-1");
    expect(eq2).toHaveBeenCalledWith("user_id", "user-1");
  });

  it("returns postNotFound when no row matches the user/post", async () => {
    mockSupabaseForUpdate({ updatedRows: [] });

    const result = await updateCommunityPost("post-1", "Nouveau titre", null);

    expect(result).toEqual({ ok: false, error: "Post introuvable." });
  });

  it("returns updateFailed when the update errors", async () => {
    mockSupabaseForUpdate({ updatedRows: null, error: new Error("boom") });

    const result = await updateCommunityPost("post-1", "Nouveau titre", null);

    expect(result).toEqual({
      ok: false,
      error: "Échec de la mise à jour du post.",
    });
  });
});

describe("deleteCommunityPost", () => {
  function mockSupabaseForDelete({
    userId = "user-1",
    deletedRows,
    deleteError = null,
    storageObjects = [],
  }: {
    userId?: string;
    deletedRows: { id: string }[] | null;
    deleteError?: unknown;
    storageObjects?: { name: string }[];
  }) {
    const select = vi
      .fn()
      .mockResolvedValue({ data: deletedRows, error: deleteError });
    const eq2 = vi.fn().mockReturnValue({ select });
    const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
    const del = vi.fn().mockReturnValue({ eq: eq1 });

    const list = vi.fn().mockResolvedValue({ data: storageObjects });
    const remove = vi.fn().mockResolvedValue({ error: null });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockReturnValue({ delete: del }),
      storage: { from: vi.fn().mockReturnValue({ list, remove }) },
    } as never);

    return { del, eq1, eq2, list, remove };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const result = await deleteCommunityPost("post-1");

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("deletes the post and its storage photos", async () => {
    const { remove } = mockSupabaseForDelete({
      deletedRows: [{ id: "post-1" }],
      storageObjects: [{ name: "0.png" }, { name: "1.jpg" }],
    });

    const result = await deleteCommunityPost("post-1");

    expect(result).toEqual({ ok: true });
    expect(remove).toHaveBeenCalledWith([
      "user-1/post-1/0.png",
      "user-1/post-1/1.jpg",
    ]);
  });

  it("returns postNotFound when no row matches the user/post", async () => {
    mockSupabaseForDelete({ deletedRows: [] });

    const result = await deleteCommunityPost("post-1");

    expect(result).toEqual({ ok: false, error: "Post introuvable." });
  });

  it("returns deleteFailed when the delete errors", async () => {
    mockSupabaseForDelete({ deletedRows: null, deleteError: new Error("boom") });

    const result = await deleteCommunityPost("post-1");

    expect(result).toEqual({
      ok: false,
      error: "Échec de la suppression du post.",
    });
  });
});

const REENCODED_PHOTO = {
  data: Buffer.from("reencoded-webp"),
  contentType: "image/webp" as const,
  extension: "webp" as const,
};

describe("uploadCommunityPostPhoto", () => {
  beforeEach(() => {
    vi.mocked(reencodeUserPhoto).mockResolvedValue({
      ok: true,
      photo: REENCODED_PHOTO,
    });
  });

  function mockSupabaseForUpload({
    userId = "user-1",
    ownedPost,
    existingPhotoCount = 0,
    uploadError = null,
    insertError = null,
    insertedPhoto = { id: "photo-1" },
    publicUrl = "https://example.test/storage/v1/object/public/community-photos/user-1/post-1/0.png",
  }: {
    userId?: string;
    ownedPost: { id: string } | null;
    existingPhotoCount?: number;
    uploadError?: unknown;
    insertError?: unknown;
    insertedPhoto?: { id: string } | null;
    publicUrl?: string;
  }) {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: ownedPost, error: null });
    const postSelectEq2 = vi.fn().mockReturnValue({ maybeSingle });
    const postSelectEq1 = vi.fn().mockReturnValue({ eq: postSelectEq2 });
    const postSelect = vi.fn().mockReturnValue({ eq: postSelectEq1 });

    const countEq = vi
      .fn()
      .mockResolvedValue({ count: existingPhotoCount, error: null });
    const countSelect = vi.fn().mockReturnValue({ eq: countEq });

    const single = vi
      .fn()
      .mockResolvedValue({ data: insertedPhoto, error: insertError });
    const insertSelect = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select: insertSelect });

    const upload = vi.fn().mockResolvedValue({ error: uploadError });
    const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl } });
    const remove = vi.fn().mockResolvedValue({ error: null });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockImplementation((table: string) =>
        table === "community_posts"
          ? { select: postSelect }
          : { select: countSelect, insert },
      ),
      storage: { from: vi.fn().mockReturnValue({ upload, getPublicUrl, remove }) },
    } as never);

    return { postSelect, countSelect, insert, upload, getPublicUrl, remove };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadCommunityPostPhoto("post-1", formData, 0);

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("rejects when no file is provided", async () => {
    mockSupabaseForUpload({ ownedPost: { id: "post-1" } });

    const result = await uploadCommunityPostPhoto("post-1", new FormData(), 0);

    expect(result).toEqual({ ok: false, error: "Choisis une image." });
  });

  it("rejects unsupported file formats", async () => {
    mockSupabaseForUpload({ ownedPost: { id: "post-1" } });
    const formData = new FormData();
    formData.set("photo", makePhotoFile({ type: "image/gif", name: "photo.gif" }));

    const result = await uploadCommunityPostPhoto("post-1", formData, 0);

    expect(result).toEqual({
      ok: false,
      error: "Format d'image non supporté (jpg, png ou webp uniquement).",
    });
  });

  it("rejects files over the 5 MB limit", async () => {
    mockSupabaseForUpload({ ownedPost: { id: "post-1" } });
    const formData = new FormData();
    formData.set("photo", makePhotoFile({ size: 5 * 1024 * 1024 + 1 }));

    const result = await uploadCommunityPostPhoto("post-1", formData, 0);

    expect(result).toEqual({
      ok: false,
      error: "L'image dépasse la taille maximale de 5 Mo.",
    });
  });

  it("returns postNotFound when the post doesn't belong to the user", async () => {
    mockSupabaseForUpload({ ownedPost: null });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadCommunityPostPhoto("post-1", formData, 0);

    expect(result).toEqual({ ok: false, error: "Post introuvable." });
  });

  it("refuses once the post already has 10 photos", async () => {
    mockSupabaseForUpload({ ownedPost: { id: "post-1" }, existingPhotoCount: 10 });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadCommunityPostPhoto("post-1", formData, 10);

    expect(result).toEqual({
      ok: false,
      error: "Un post ne peut pas avoir plus de 10 photos.",
    });
  });

  it("rejects a file whose content is not a real image, without uploading it", async () => {
    const { upload } = mockSupabaseForUpload({ ownedPost: { id: "post-1" } });
    vi.mocked(reencodeUserPhoto).mockResolvedValueOnce({
      ok: false,
      reason: "not-an-image",
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadCommunityPostPhoto("post-1", formData, 0);

    expect(result).toEqual({
      ok: false,
      error: "Format d'image non supporté (jpg, png ou webp uniquement).",
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it("refuses an SVG renamed photo.png and declared image/png — checked by its bytes, never decoded", async () => {
    const { upload } = mockSupabaseForUpload({ ownedPost: { id: "post-1" } });
    // The real check, not the mock: the first bytes decide, never the name
    // or the declared type (sharp would decode an SVG buffer — next/og needs it).
    const actual = await vi.importActual<
      typeof import("../../../server/images/reencode-user-photo")
    >("../../../server/images/reencode-user-photo");
    vi.mocked(reencodeUserPhoto).mockImplementationOnce(actual.reencodeUserPhoto);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>';
    const formData = new FormData();
    formData.set("photo", new File([svg], "photo.png", { type: "image/png" }));

    const result = await uploadCommunityPostPhoto("post-1", formData, 0);

    expect(result).toEqual({
      ok: false,
      error: "Format d'image non supporté (jpg, png ou webp uniquement).",
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it("uploads the re-encoded WebP to {user_id}/{post_id}/{index}.webp and inserts a photo row", async () => {
    const { upload, insert } = mockSupabaseForUpload({
      ownedPost: { id: "post-1" },
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadCommunityPostPhoto("post-1", formData, 2);

    expect(result).toEqual({
      ok: true,
      photoId: "photo-1",
      photoUrl:
        "https://example.test/storage/v1/object/public/community-photos/user-1/post-1/0.png",
    });
    expect(reencodeUserPhoto).toHaveBeenCalledWith(expect.any(ArrayBuffer));
    expect(upload).toHaveBeenCalledWith(
      "user-1/post-1/2.webp",
      REENCODED_PHOTO.data,
      { contentType: "image/webp", upsert: true },
    );
    expect(insert).toHaveBeenCalledWith({
      post_id: "post-1",
      photo_url:
        "https://example.test/storage/v1/object/public/community-photos/user-1/post-1/0.png",
      display_order: 2,
    });
  });

  it("returns photoUploadFailed when the storage upload errors", async () => {
    mockSupabaseForUpload({
      ownedPost: { id: "post-1" },
      uploadError: new Error("boom"),
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadCommunityPostPhoto("post-1", formData, 0);

    expect(result).toEqual({ ok: false, error: "Échec de l'envoi de la photo." });
  });

  it("removes the uploaded file and returns an error when the row insert fails", async () => {
    const { remove } = mockSupabaseForUpload({
      ownedPost: { id: "post-1" },
      insertError: new Error("boom"),
      insertedPhoto: null,
    });
    const formData = new FormData();
    formData.set("photo", makePhotoFile());

    const result = await uploadCommunityPostPhoto("post-1", formData, 0);

    expect(result).toEqual({ ok: false, error: "Échec de l'envoi de la photo." });
    expect(remove).toHaveBeenCalledWith(["user-1/post-1/0.webp"]);
  });

  it("rate-limits repeated uploads from the same authenticated user beyond 10 per minute", async () => {
    const userId = "user-photo-rate-limit-target";
    mockSupabaseForUpload({ userId, ownedPost: { id: "post-1" } });

    for (let i = 0; i < 10; i += 1) {
      const formData = new FormData();
      formData.set("photo", makePhotoFile());
      const result = await uploadCommunityPostPhoto("post-1", formData, i);
      expect(result.ok).toBe(true);
    }

    const formData = new FormData();
    formData.set("photo", makePhotoFile());
    const result = await uploadCommunityPostPhoto("post-1", formData, 10);

    expect(result).toEqual({
      ok: false,
      error: "Trop d'actions en peu de temps : réessaie dans une minute.",
    });
  });
});

describe("deleteCommunityPostPhoto", () => {
  function mockSupabaseForDeletePhoto({
    userId = "user-1",
    photo,
    ownedPost,
    deleteError = null,
  }: {
    userId?: string;
    photo: { id: string; photo_url: string; post_id: string } | null;
    ownedPost?: { id: string } | null;
    deleteError?: unknown;
  }) {
    const photoMaybeSingle = vi
      .fn()
      .mockResolvedValue({ data: photo, error: null });
    const photoSelectEq = vi.fn().mockReturnValue({ maybeSingle: photoMaybeSingle });
    const photoSelect = vi.fn().mockReturnValue({ eq: photoSelectEq });

    const postMaybeSingle = vi
      .fn()
      .mockResolvedValue({ data: ownedPost ?? null, error: null });
    const postSelectEq2 = vi.fn().mockReturnValue({ maybeSingle: postMaybeSingle });
    const postSelectEq1 = vi.fn().mockReturnValue({ eq: postSelectEq2 });
    const postSelect = vi.fn().mockReturnValue({ eq: postSelectEq1 });

    const deleteEq = vi.fn().mockResolvedValue({ error: deleteError });
    const del = vi.fn().mockReturnValue({ eq: deleteEq });

    const remove = vi.fn().mockResolvedValue({ error: null });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockImplementation((table: string) =>
        table === "community_posts"
          ? { select: postSelect }
          : { select: photoSelect, delete: del },
      ),
      storage: { from: vi.fn().mockReturnValue({ remove }) },
    } as never);

    return { photoSelect, postSelect, del, deleteEq, remove };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const result = await deleteCommunityPostPhoto("photo-1");

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("returns photoNotFound when the photo doesn't exist", async () => {
    mockSupabaseForDeletePhoto({ photo: null });

    const result = await deleteCommunityPostPhoto("photo-1");

    expect(result).toEqual({ ok: false, error: "Photo introuvable." });
  });

  it("returns photoNotFound when the parent post doesn't belong to the user", async () => {
    mockSupabaseForDeletePhoto({
      photo: {
        id: "photo-1",
        photo_url:
          "https://example.test/storage/v1/object/public/community-photos/user-1/post-1/0.png",
        post_id: "post-1",
      },
      ownedPost: null,
    });

    const result = await deleteCommunityPostPhoto("photo-1");

    expect(result).toEqual({ ok: false, error: "Photo introuvable." });
  });

  it("deletes the row and the storage object for the owner", async () => {
    const { remove } = mockSupabaseForDeletePhoto({
      photo: {
        id: "photo-1",
        photo_url:
          "https://example.test/storage/v1/object/public/community-photos/user-1/post-1/0.png",
        post_id: "post-1",
      },
      ownedPost: { id: "post-1" },
    });

    const result = await deleteCommunityPostPhoto("photo-1");

    expect(result).toEqual({ ok: true });
    expect(remove).toHaveBeenCalledWith(["user-1/post-1/0.png"]);
  });

  it("returns photoDeleteFailed when the delete errors", async () => {
    mockSupabaseForDeletePhoto({
      photo: {
        id: "photo-1",
        photo_url:
          "https://example.test/storage/v1/object/public/community-photos/user-1/post-1/0.png",
        post_id: "post-1",
      },
      ownedPost: { id: "post-1" },
      deleteError: new Error("boom"),
    });

    const result = await deleteCommunityPostPhoto("photo-1");

    expect(result).toEqual({
      ok: false,
      error: "Échec de la suppression de la photo.",
    });
  });
});

describe("createComment", () => {
  function mockSupabaseForCreateComment({
    userId = "user-1",
    insertedComment,
    insertError = null,
  }: {
    userId?: string;
    insertedComment?: { id: string } | null;
    insertError?: unknown;
  }) {
    const single = vi
      .fn()
      .mockResolvedValue({ data: insertedComment ?? null, error: insertError });
    const insertSelect = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select: insertSelect });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockReturnValue({ insert }),
    } as never);

    return { insert, insertSelect, single };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const result = await createComment("post-1", "Superbe build !");

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("rejects an empty comment without querying the database", async () => {
    const { insert } = mockSupabaseForCreateComment({});

    const result = await createComment("post-1", "   ");

    expect(result).toEqual({
      ok: false,
      error: "Le commentaire doit contenir entre 1 et 1000 caractères.",
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("rejects a comment longer than 1000 characters", async () => {
    mockSupabaseForCreateComment({});

    const result = await createComment("post-1", "a".repeat(1001));

    expect(result).toEqual({
      ok: false,
      error: "Le commentaire doit contenir entre 1 et 1000 caractères.",
    });
  });

  it("creates the comment with trimmed content", async () => {
    const { insert } = mockSupabaseForCreateComment({
      insertedComment: { id: "comment-1" },
    });

    const result = await createComment("post-1", "  Superbe build !  ");

    expect(result).toEqual({ ok: true, commentId: "comment-1" });
    expect(insert).toHaveBeenCalledWith({
      post_id: "post-1",
      user_id: "user-1",
      content: "Superbe build !",
    });
  });

  it("returns commentCreateFailed when the insert errors", async () => {
    mockSupabaseForCreateComment({ insertError: new Error("boom") });

    const result = await createComment("post-1", "Superbe build !");

    expect(result).toEqual({
      ok: false,
      error: "Échec de la publication du commentaire.",
    });
  });

  it("returns tooManyRequests when the database rate limit rejects the insert", async () => {
    mockSupabaseForCreateComment({
      insertError: { code: "PT429", message: "rate_limit_exceeded" },
    });

    const result = await createComment("post-1", "Superbe build !");

    expect(result).toEqual({
      ok: false,
      error: "Trop d'actions en peu de temps : réessaie dans une minute.",
    });
  });

  it("rate-limits repeated calls from the same authenticated user beyond 20 per minute", async () => {
    const userId = "user-comment-rate-limit-target";
    mockSupabaseForCreateComment({ userId, insertedComment: { id: "comment-1" } });

    for (let i = 0; i < 20; i += 1) {
      const result = await createComment("post-1", "Superbe build !");
      expect(result.ok).toBe(true);
    }

    const result = await createComment("post-1", "Superbe build !");

    expect(result).toEqual({
      ok: false,
      error: "Trop d'actions en peu de temps : réessaie dans une minute.",
    });
  });
});

describe("deleteComment", () => {
  function mockSupabaseForDeleteComment({
    userId = "user-1",
    deletedRows,
    deleteError = null,
  }: {
    userId?: string;
    deletedRows: { id: string }[] | null;
    deleteError?: unknown;
  }) {
    const select = vi
      .fn()
      .mockResolvedValue({ data: deletedRows, error: deleteError });
    const eq2 = vi.fn().mockReturnValue({ select });
    const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
    const del = vi.fn().mockReturnValue({ eq: eq1 });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockReturnValue({ delete: del }),
    } as never);

    return { del, eq1, eq2 };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const result = await deleteComment("comment-1");

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("deletes the comment for its author", async () => {
    const { del, eq1, eq2 } = mockSupabaseForDeleteComment({
      deletedRows: [{ id: "comment-1" }],
    });

    const result = await deleteComment("comment-1");

    expect(result).toEqual({ ok: true });
    expect(del).toHaveBeenCalled();
    expect(eq1).toHaveBeenCalledWith("id", "comment-1");
    expect(eq2).toHaveBeenCalledWith("user_id", "user-1");
  });

  it("returns commentNotFound when no row matches the user/comment", async () => {
    mockSupabaseForDeleteComment({ deletedRows: [] });

    const result = await deleteComment("comment-1");

    expect(result).toEqual({ ok: false, error: "Commentaire introuvable." });
  });

  it("returns commentDeleteFailed when the delete errors", async () => {
    mockSupabaseForDeleteComment({ deletedRows: null, deleteError: new Error("boom") });

    const result = await deleteComment("comment-1");

    expect(result).toEqual({
      ok: false,
      error: "Échec de la suppression du commentaire.",
    });
  });

  it("rate-limits repeated calls from the same authenticated user beyond 20 per minute", async () => {
    const userId = "user-comment-delete-rate-limit-target";
    mockSupabaseForDeleteComment({ userId, deletedRows: [{ id: "comment-1" }] });

    for (let i = 0; i < 20; i += 1) {
      const result = await deleteComment("comment-1");
      expect(result.ok).toBe(true);
    }

    const result = await deleteComment("comment-1");

    expect(result).toEqual({
      ok: false,
      error: "Trop d'actions en peu de temps : réessaie dans une minute.",
    });
  });
});

describe("likePost", () => {
  function mockSupabaseForLikePost({
    userId = "user-1",
    insertError = null,
  }: {
    userId?: string;
    insertError?: unknown;
  }) {
    const insert = vi.fn().mockResolvedValue({ error: insertError });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockReturnValue({ insert }),
    } as never);

    return { insert };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const result = await likePost("post-1");

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("inserts a like row for the authenticated user", async () => {
    const { insert } = mockSupabaseForLikePost({});

    const result = await likePost("post-1");

    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith({ post_id: "post-1", user_id: "user-1" });
  });

  it("treats an already-liked post (primary key violation) as success", async () => {
    mockSupabaseForLikePost({
      insertError: { code: "23505", message: "duplicate key" },
    });

    const result = await likePost("post-1");

    expect(result).toEqual({ ok: true });
  });

  it("returns likeFailed for any other insert error", async () => {
    mockSupabaseForLikePost({ insertError: new Error("boom") });

    const result = await likePost("post-1");

    expect(result).toEqual({ ok: false, error: "Échec du like." });
  });

  it("returns tooManyRequests when the database rate limit rejects the insert", async () => {
    mockSupabaseForLikePost({
      insertError: { code: "PT429", message: "rate_limit_exceeded" },
    });

    const result = await likePost("post-1");

    expect(result).toEqual({
      ok: false,
      error: "Trop d'actions en peu de temps : réessaie dans une minute.",
    });
  });

  it("rate-limits repeated calls from the same authenticated user beyond 60 per minute", async () => {
    const userId = "user-like-rate-limit-target";
    mockSupabaseForLikePost({ userId });

    for (let i = 0; i < 60; i += 1) {
      const result = await likePost("post-1");
      expect(result.ok).toBe(true);
    }

    const result = await likePost("post-1");

    expect(result).toEqual({
      ok: false,
      error: "Trop d'actions en peu de temps : réessaie dans une minute.",
    });
  });
});

describe("unlikePost", () => {
  function mockSupabaseForUnlikePost({
    userId = "user-1",
    deleteError = null,
  }: {
    userId?: string;
    deleteError?: unknown;
  }) {
    const eq2 = vi.fn().mockResolvedValue({ error: deleteError });
    const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
    const del = vi.fn().mockReturnValue({ eq: eq1 });

    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: userId } } }),
      },
      from: vi.fn().mockReturnValue({ delete: del }),
    } as never);

    return { del, eq1, eq2 };
  }

  it("refuses when no user is authenticated", async () => {
    mockUnauthenticated();

    const result = await unlikePost("post-1");

    expect(result).toEqual({
      ok: false,
      error: "Connecte-toi pour publier sur la communauté.",
    });
  });

  it("deletes the like row for the authenticated user", async () => {
    const { del, eq1, eq2 } = mockSupabaseForUnlikePost({});

    const result = await unlikePost("post-1");

    expect(result).toEqual({ ok: true });
    expect(del).toHaveBeenCalled();
    expect(eq1).toHaveBeenCalledWith("post_id", "post-1");
    expect(eq2).toHaveBeenCalledWith("user_id", "user-1");
  });

  it("returns unlikeFailed when the delete errors", async () => {
    mockSupabaseForUnlikePost({ deleteError: new Error("boom") });

    const result = await unlikePost("post-1");

    expect(result).toEqual({ ok: false, error: "Échec du retrait du like." });
  });

  it("rate-limits repeated calls from the same authenticated user beyond 60 per minute", async () => {
    const userId = "user-unlike-rate-limit-target";
    mockSupabaseForUnlikePost({ userId });

    for (let i = 0; i < 60; i += 1) {
      const result = await unlikePost("post-1");
      expect(result.ok).toBe(true);
    }

    const result = await unlikePost("post-1");

    expect(result).toEqual({
      ok: false,
      error: "Trop d'actions en peu de temps : réessaie dans une minute.",
    });
  });
});
