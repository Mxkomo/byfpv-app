import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProviderProductFcEscStackPublicationWithdrawalActionResult } from "@/server/provider-product-review/provider-product-fc-esc-stack-publication-withdrawal-action-types";
import { ProviderProductFcEscStackPublicationControls } from "./provider-product-fc-esc-stack-publication-controls";

type WithdrawalAction = (
  formData: FormData,
) => Promise<ProviderProductFcEscStackPublicationWithdrawalActionResult>;

const withdrawalFormMock = vi.hoisted(() => ({
  render: vi.fn(),
}));

vi.mock("./provider-product-fc-esc-stack-publication-withdrawal-form", () => ({
  ProviderProductFcEscStackPublicationWithdrawalForm: ({
    providerProductId,
    action,
  }: {
    providerProductId: string;
    action: WithdrawalAction;
  }) => {
    withdrawalFormMock.render({ providerProductId, action });
    return <form data-testid="stack-withdrawal-form">{providerProductId}</form>;
  },
}));

const action = vi.fn<WithdrawalAction>();
action.mockResolvedValue({
  ok: false,
  code: "withdrawal-failed",
  message: "Échec synthétique.",
  issues: [],
});

function render(
  publicationState: Parameters<
    typeof ProviderProductFcEscStackPublicationControls
  >[0]["publicationState"],
  withdrawalEnabled = true,
) {
  return renderToStaticMarkup(
    <ProviderProductFcEscStackPublicationControls
      providerProductId="provider-stack-1"
      publicationState={publicationState}
      withdrawalEnabled={withdrawalEnabled}
      withdrawalAction={action}
    />,
  );
}

beforeEach(() => {
  action.mockClear();
  withdrawalFormMock.render.mockClear();
});

afterEach(() => {
  expect(action).not.toHaveBeenCalled();
});

describe("FC ESC Stack publication controls", () => {
  it("does not render stack controls for a component target", () => {
    expect(
      render({ state: "conflict", reason: "component-target" }),
    ).toBe("");
  });

  it("keeps not-published neutral without a canonical draft", () => {
    const html = render({ state: "not-published" });

    expect(html).toContain("Aucune publication enregistrée");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Publier");
  });

  it("renders the published state and withdrawal control", () => {
    const html = render({
      state: "published",
      publicationId: "publication-1",
      publicBundleId: "bundle-1",
      bundleType: "fc-esc-stack",
      slug: "stack-1",
      publicationStatus: "published",
      bundleCatalogStatus: "active",
    });

    expect(html).toContain("Stack publiée");
    expect(html).toContain("Slug public : stack-1");
    expect(html).toContain("bundle-1");
    expect(html).toContain('data-testid="stack-withdrawal-form"');
    expect(html).toContain("provider-stack-1");
    expect(withdrawalFormMock.render).toHaveBeenCalledWith({
      providerProductId: "provider-stack-1",
      action,
    });
  });

  it("does not offer withdrawal when the feature is disabled", () => {
    const html = render(
      {
        state: "published",
        publicationId: "publication-1",
        publicBundleId: "bundle-1",
        bundleType: "fc-esc-stack",
        slug: "stack-1",
        publicationStatus: "published",
        bundleCatalogStatus: "active",
      },
      false,
    );

    expect(html).toContain("désactivé");
    expect(html).not.toContain('data-testid="stack-withdrawal-form"');
  });

  it("renders the withdrawn state with a stable time element", () => {
    const withdrawnAt = "2026-07-23T10:00:00.000Z";
    const html = render({
      state: "withdrawn",
      publicationId: "publication-1",
      publicBundleId: "bundle-1",
      bundleType: "fc-esc-stack",
      slug: "stack-1",
      publicationStatus: "withdrawn",
      bundleCatalogStatus: "withdrawn",
      withdrawnAt,
    });

    expect(html).toContain("Publication retirée");
    expect(html).toContain(`dateTime=\"${withdrawnAt}\"`);
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Retirer la publication");
  });

  it.each([
    "multiple-targets",
    "targetless-publication",
    "missing-bundle",
    "unsupported-bundle-type",
    "inconsistent-status",
  ] as const)("blocks the %s conflict", (reason) => {
    const html = render({ state: "conflict", reason });

    expect(html).toContain("État de publication incohérent");
    expect(html).toContain("Aucune action n");
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("<form");
  });
});
