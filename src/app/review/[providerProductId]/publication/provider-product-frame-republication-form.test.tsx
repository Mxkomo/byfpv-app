// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FrameRepublicationPreparation } from "@/server/frame-republication/frame-republication-types";
import type { ProviderProductFrameRepublicationActionState } from "./provider-product-frame-republication-action-state";
import { ProviderProductFrameRepublicationForm } from "./provider-product-frame-republication-form";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const containers: HTMLElement[] = [];
const initialState = { status: "idle" } as const satisfies ProviderProductFrameRepublicationActionState;

afterEach(() => {
  containers.splice(0).forEach((container) => container.remove());
});

function preparation(eligible = true): FrameRepublicationPreparation {
  return {
    eligible,
    blockers: eligible ? [] : ["La source structurée a changé."],
    analysis: null,
    specifications: eligible
      ? {
          frame_format: "squashed-x",
          digital_vtx_mount_patterns_mm: null,
          wheelbase_mm: 225,
          max_prop_size_inches: 5,
          motor_mount_patterns_mm: ["16x16", "19x19"],
          stack_mount_patterns_mm: ["30.5x30.5"],
          camera_widths_mm: [20],
          frame_weight_grams: 165.1,
        }
      : null,
    snapshot: {
      product: null,
      publication: eligible ? {
        id: "9ea59158-be82-4381-8be9-72680617d36d",
        providerProductId: "c036bb35-0ba1-410b-8637-aeea2a534fb7",
        publicComponentId: "ae4dabc1-b595-4ca4-bc5f-693a86f2b943",
        status: "withdrawn",
        structuredSpecSourceEventId: null,
      } : null,
      component: eligible ? {
        id: "ae4dabc1-b595-4ca4-bc5f-693a86f2b943",
        category: "frame",
        brand: "GEPRC",
        model: "Old model",
        slug: "old-slug",
        description: null,
        imageUrl: null,
        specifications: {},
        priceCents: null,
        catalogStatus: "withdrawn",
        withdrawnAt: new Date(),
      } : null,
      resolution: eligible ? {
        providerProductId: "c036bb35-0ba1-410b-8637-aeea2a534fb7",
        selectedConfiguration: "wide-x",
        detectedConfigurations: ["dc", "wide-x"],
        sourceSnapshotId: "6cd1c695-72f2-413d-98f3-567bb5cd5449",
        analyzerVersion: "frame-commercial-config-v1",
        revision: 1,
        createdBy: "review-manual-frame-configuration",
        createdAt: new Date(),
        updatedAt: new Date(),
        currentEvent: {
          id: "ac412aaf-aa54-4e93-bf4b-ee207ed9d124",
          providerProductId: "c036bb35-0ba1-410b-8637-aeea2a534fb7",
          selectedConfiguration: "wide-x",
          detectedConfigurations: ["dc", "wide-x"],
          sourceSnapshotId: "6cd1c695-72f2-413d-98f3-567bb5cd5449",
          analyzerVersion: "frame-commercial-config-v1",
          revision: 1,
          createdBy: "review-manual-frame-configuration",
          createdAt: new Date(),
        },
      } : null,
      source: eligible ? {
        id: "7eeea70d-1e22-4aaf-b46a-f5797dbaa4b6",
        category: "frame",
        revision: 2,
        sourceSnapshotId: "6cd1c695-72f2-413d-98f3-567bb5cd5449",
        currentExtractionId: "6f6cb37d-bb9b-4b99-a6da-4abc3ebcf0fe",
        frameConfigurationResolutionEventId: "ac412aaf-aa54-4e93-bf4b-ee207ed9d124",
        currentEventId: "a410c176-b1ef-499c-991e-4548d4c18735",
        currentEventSourceSnapshotId: "6cd1c695-72f2-413d-98f3-567bb5cd5449",
        specs: {},
        extraction: null,
      } : null,
      publicationCount: 1,
      activePublicationCount: 0,
      otherActiveLinkedComponentCount: 0,
    },
  };
}

async function render(prep = preparation()) {
  const container = document.createElement("div");
  document.body.append(container);
  containers.push(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <ProviderProductFrameRepublicationForm
        action={vi.fn(async () => initialState)}
        initialState={initialState}
        preparation={prep}
      />,
    );
  });
  return container;
}

describe("frame republication form", () => {
  it("shows exact blockers instead of a form when ineligible", async () => {
    const container = await render(preparation(false));
    expect(container.textContent).toContain("Republication bloquée");
    expect(container.textContent).toContain("La source structurée a changé.");
    expect(container.querySelector("form")).toBeNull();
  });

  it("shows the withdrawn state, source, resolution and canonical specs", async () => {
    const container = await render();
    expect(container.textContent).toContain("Republier le composant corrigé");
    expect(container.textContent).toContain("Wide X");
    expect(container.textContent).toContain("frame_weight_grams");
    expect(container.textContent).toContain("165.1");
    expect(container.querySelector('input[name="expectedStructuredSourceRevision"]')?.getAttribute("value")).toBe("2");
  });

  it("starts with no confirmations and enables submit only after all three", async () => {
    const container = await render();
    const checkboxes = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    const button = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(checkboxes).toHaveLength(3);
    expect(checkboxes.every((checkbox) => !checkbox.checked)).toBe(true);
    expect(button.disabled).toBe(true);
    for (const checkbox of checkboxes) {
      await act(async () => {
        checkbox.click();
      });
    }
    expect(button.disabled).toBe(false);
  });

  it("invalidates identity confirmation when name or slug changes", async () => {
    const container = await render();
    const identity = container.querySelector<HTMLInputElement>('#confirm-frame-republication-identity')!;
    await act(async () => identity.click());
    expect(identity.checked).toBe(true);
    const name = container.querySelector<HTMLInputElement>('#frame-republication-public-name')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(name, "GEPRC Mark5 O4 Pro Wide X");
      name.dispatchEvent(new InputEvent("input", { bubbles: true }));
    });
    expect(identity.checked).toBe(false);
  });

  it("keeps accessible labels and visible focus tokens", async () => {
    const container = await render();
    for (const id of [
      "confirm-frame-republication-specifications",
      "confirm-frame-republication-identity",
      "confirm-frame-republication-now",
    ]) {
      expect(container.querySelector(`label[for="${id}"]`)).not.toBeNull();
    }
    expect(container.innerHTML).toContain("focus-visible:ring-2");
  });
});
