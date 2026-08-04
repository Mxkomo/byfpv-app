import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FcEscStackPublicationDraft } from "../fc-esc-stack-publication/fc-esc-stack-publication-types";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  getRuntime: vi.fn(),
  getProduct: vi.fn(),
  resolveDraft: vi.fn(),
  prepare: vi.fn(),
  executePublication: vi.fn(),
  getStructuredSource: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("./provider-product-review-runtime", () => ({
  getProviderProductReviewRuntime: mocks.getRuntime,
}));
vi.mock("./provider-product-review", () => ({
  getProviderProductReviewProduct: mocks.getProduct,
}));
vi.mock("./provider-product-fc-esc-stack-publication-draft", () => ({
  resolveProviderProductFcEscStackPublicationDraft: mocks.resolveDraft,
}));
vi.mock("../fc-esc-stack-publication/prepare-fc-esc-stack-publication", () => ({
  prepareFcEscStackPublication: mocks.prepare,
}));

import { publishProviderProductFcEscStackCanonicalAction } from "./provider-product-fc-esc-stack-canonical-publication-action";

const draft = Object.freeze({
  providerProductId: "provider-stack-1",
  bundleType: "fc-esc-stack",
  integrationMode: "two-board-stack",
  brand: "ByFPV",
  model: "F405 50A Stack",
  slug: "byfpv-f405-50a-stack",
  description: null,
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 13,
  totalWeightGrams: 23,
  items: Object.freeze([]),
}) as unknown as FcEscStackPublicationDraft;

function formData(
  extractionId = "extraction-1",
  intent: "preview" | "publish" = "publish",
) {
  const form = new FormData();
  form.set("intent", intent);
  form.set("providerProductId", "provider-stack-1");
  form.set("extractionId", extractionId);
  form.set("structuredSourceRevision", "2");
  if (intent === "publish") {
    form.set("confirmPublication", "on");
  }
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getRuntime.mockReturnValue({
    repository: {},
    structuredSpecSourceRepository: {
      getFcEscStackSource: mocks.getStructuredSource,
    },
    fcEscStackLifecycle: { executePublication: mocks.executePublication },
  });
  mocks.getStructuredSource.mockResolvedValue({
    revision: 2,
    currentExtractionId: "extraction-1",
  });
  mocks.getProduct.mockResolvedValue({
    id: "provider-stack-1",
    reviewStatus: "approved",
    reviewedCategory: "fc-esc-stack",
  });
  mocks.resolveDraft.mockReturnValue({
    kind: "available",
    extractionId: "extraction-1",
    extractorVersion: "spec-rules-v3",
    extractedAt: new Date("2026-07-23T20:00:00.000Z"),
    draftSourceVersion: "fc-esc-stack-draft-v1",
    draft,
  });
  mocks.prepare.mockReturnValue({ readiness: { ready: true, blockers: [] } });
  mocks.executePublication.mockResolvedValue({
    providerProductId: "provider-stack-1",
    publicationId: "publication-1",
    publicBundleId: "bundle-1",
    slug: "byfpv-f405-50a-stack",
    publicationStatus: "published",
    changed: true,
  });
});

describe("publishProviderProductFcEscStackCanonicalAction", () => {
  it("publishes the server-resolved canonical draft", async () => {
    const preview =
      await publishProviderProductFcEscStackCanonicalAction(
        null,
        formData("extraction-1", "preview"),
      );
    const result = await publishProviderProductFcEscStackCanonicalAction(
      preview,
      formData(),
    );

    expect(result).toMatchObject({ ok: true, publicBundleId: "bundle-1" });
    expect(mocks.executePublication).toHaveBeenCalledWith({
      input: {
        providerProductId: "provider-stack-1",
        structuredSourceRevision: 2,
        draft,
      },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledTimes(2);
  });

  it("rejects a stale extraction before publication", async () => {
    const result = await publishProviderProductFcEscStackCanonicalAction(
      formData("old-extraction"),
    );

    expect(result).toMatchObject({
      ok: false,
      code: "publication-not-ready",
      issues: [
        {
          field: "structuredSourceRevision",
          code: "stale-structured-source",
        },
      ],
    });
    expect(mocks.executePublication).not.toHaveBeenCalled();
  });

  it("rejects extra client-supplied draft fields", async () => {
    const form = formData();
    form.set("fcMcu", "forged");

    const result = await publishProviderProductFcEscStackCanonicalAction(form);

    expect(result).toMatchObject({ ok: false, code: "invalid-input" });
    expect(mocks.getRuntime).not.toHaveBeenCalled();
  });

  it("tolerates React's auto-injected $ACTION_ server action fields", async () => {
    const form = formData("extraction-1", "preview");
    form.set("$ACTION_REF_1", "1");
    form.set("$ACTION_1:0", "[]");

    const result = await publishProviderProductFcEscStackCanonicalAction(form);

    expect(result).toMatchObject({ ok: true, kind: "validated-preview" });
  });

  it("requires explicit publication confirmation", async () => {
    const form = formData();
    form.delete("confirmPublication");

    const result =
      await publishProviderProductFcEscStackCanonicalAction(form);

    expect(result).toMatchObject({ ok: false, code: "invalid-input" });
    expect(mocks.executePublication).not.toHaveBeenCalled();
  });

  it("requires a current preview before publication", async () => {
    const result =
      await publishProviderProductFcEscStackCanonicalAction(null, formData());

    expect(result).toMatchObject({ ok: false, code: "preview-required" });
    expect(mocks.executePublication).not.toHaveBeenCalled();
  });

  it("invalidates a preview when the structured revision changes", async () => {
    const preview =
      await publishProviderProductFcEscStackCanonicalAction(
        null,
        formData("extraction-1", "preview"),
      );
    const changed = formData("extraction-2");
    changed.set("structuredSourceRevision", "3");
    mocks.getStructuredSource.mockResolvedValue({
      revision: 3,
      currentExtractionId: "extraction-2",
    });
    mocks.resolveDraft.mockReturnValue({
      kind: "available",
      extractionId: "extraction-2",
      extractorVersion: "spec-rules-v3",
      extractedAt: new Date("2026-07-23T20:00:00.000Z"),
      draftSourceVersion: "fc-esc-stack-draft-v1",
      draft,
    });

    const result =
      await publishProviderProductFcEscStackCanonicalAction(preview, changed);

    expect(result).toMatchObject({ ok: false, code: "preview-required" });
    expect(mocks.executePublication).not.toHaveBeenCalled();
  });

  it("rejects publication when the reviewed category is not the stack", async () => {
    mocks.getProduct.mockResolvedValue({
      id: "provider-stack-1",
      reviewStatus: "approved",
      reviewedCategory: "esc",
    });

    const result =
      await publishProviderProductFcEscStackCanonicalAction(
        null,
        formData("extraction-1", "preview"),
      );

    expect(result).toMatchObject({
      ok: false,
      code: "publication-not-ready",
      issues: [
        expect.objectContaining({ code: "reviewed-category-mismatch" }),
      ],
    });
  });
});
