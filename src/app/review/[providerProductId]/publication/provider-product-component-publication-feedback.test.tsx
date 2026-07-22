import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  ProviderProductComponentPublicationActionState,
} from "@/server/provider-product-component-publication-action";
import {
  prepareFramePublicationDraft,
} from "../../../../server/provider-publication-readiness";
import { ProviderProductComponentPublicationFeedback } from "./provider-product-component-publication-feedback";

const previewState = {
  kind: "validated-preview",
  category: "frame",
  parsedForm: {
    category: "frame",
    intent: "preview",
    confirmed: false,
    executionArguments: {
      input: {
        providerProductId: "provider-product-preview-secret",
        overrides: {
          brand: "Secret Brand",
          model: "Secret Model",
        },
        acknowledgedQualityWarnings: [],
      },
    },
  },
  evaluation: {
    category: "frame",
    draft: prepareFramePublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-preview-secret",
        reviewStatus: "approved",
        reviewedCategory: "frame",
        title: "Secret Frame",
        imageUrl: null,
      },
      extraction: null,
    }),
    quality: {
      blockers: [],
      warnings: [],
      acknowledgedWarnings: [],
      unacknowledgedWarnings: [],
      staleAcknowledgements: [],
      canProceedToPublicationValidation: false,
    },
  },
} satisfies ProviderProductComponentPublicationActionState;

const publishedState = {
  kind: "published",
  category: "motor",
  result: {
    providerProductId: "provider-product-technical",
    publicComponentId: "component-technical",
    publicationId: "publication-technical",
    category: "motor",
    slug: "motor-public-slug",
    publicationStatus: "published",
    componentCatalogStatus: "active",
    acknowledgedWarningCodes: ["missing-motor-title-signal"],
    changed: true,
  },
} satisfies ProviderProductComponentPublicationActionState;

function render(state: ProviderProductComponentPublicationActionState) {
  return renderToStaticMarkup(
    <ProviderProductComponentPublicationFeedback state={state} />,
  );
}

describe("ProviderProductComponentPublicationFeedback", () => {
  it("renders nothing for idle", () => {
    expect(render({ kind: "idle" })).toBe("");
  });

  it("renders preview as a polite status", () => {
    const html = render(previewState);

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Formulaire validé");
  });

  it("does not present preview as readiness, quality, or publication success", () => {
    const html = render(previewState);

    expect(html).toContain("pas encore été publié");
    expect(html).not.toContain("Publication enregistrée");
    expect(html).not.toContain("readiness");
    expect(html).not.toContain("qualite validee");
  });

  it("renders a published state as a polite success status", () => {
    const html = render(publishedState);

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Publication enregistrée");
    expect(html).toContain("catalogue public");
  });

  it("renders an explicit public component link", () => {
    const html = render(publishedState);

    expect(html).toContain('href="/builder/components/motor/motor-public-slug"');
    expect(html).toContain("Voir le composant public");
  });

  it("renders the ESC public link from the server result", () => {
    const html = render({
      kind: "published",
      category: "esc",
      result: {
        providerProductId: "provider-product-esc",
        publicComponentId: "component-esc",
        publicationId: "publication-esc",
        category: "esc",
        slug: "server-esc-slug",
        publicationStatus: "published",
        componentCatalogStatus: "active",
        acknowledgedWarningCodes: [],
        changed: true,
      },
    });
    expect(html).toContain(
      'href="/builder/components/esc/server-esc-slug"',
    );
    expect(html).toContain("Publication enregistrée");
  });

  it("renders errors as assertive alerts", () => {
    const html = render({
      kind: "error",
      code: "publication-failed",
      message: "Publication impossible pour le moment.",
      issues: [],
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-live="assertive"');
    expect(html).toContain("Publication impossible pour le moment.");
  });

  it("renders safe field issues as a list", () => {
    const html = render({
      kind: "error",
      category: "frame",
      code: "invalid-form-data",
      message: "Formulaire invalide.",
      issues: [
        {
          field: "slug",
          code: "invalid-value",
          message: "Valeur de formulaire invalide.",
        },
      ],
    });

    expect(html).toContain("<ul");
    expect(html).toContain("slug");
    expect(html).toContain("Valeur de formulaire invalide.");
    expect(html).not.toContain("invalid-value");
  });

  it("does not render technical identifiers or diagnostic fields", () => {
    const html = render(publishedState);

    expect(html).not.toContain("provider-product-technical");
    expect(html).not.toContain("component-technical");
    expect(html).not.toContain("publication-technical");
    expect(html).not.toContain("acknowledgedWarningCodes");
    expect(html).not.toContain("stack");
    expect(html).not.toContain("cause");
  });

  it("does not render complete parsedForm or result payloads", () => {
    const previewHtml = render(previewState);
    const publishedHtml = render(publishedState);

    expect(previewHtml).not.toContain("provider-product-preview-secret");
    expect(previewHtml).not.toContain("Secret Brand");
    expect(previewHtml).not.toContain("Secret Model");
    expect(previewHtml).not.toContain("executionArguments");
    expect(publishedHtml).not.toContain("missing-motor-title-signal");
    expect(publishedHtml).not.toContain("componentCatalogStatus");
  });

  it("does not mutate frozen props or nested state", () => {
    const result = Object.freeze({
      providerProductId: "provider-product-propeller",
      publicComponentId: "component-propeller",
      publicComponentSlug: "propeller-slug",
      publicationId: "publication-propeller",
      publicationStatus: "published" as const,
    });
    const state = Object.freeze({
      kind: "published" as const,
      category: "propeller" as const,
      result,
    });

    expect(() => render(state)).not.toThrow();
    expect(state.result).toBe(result);
    expect(Object.isFrozen(state)).toBe(true);
    expect(Object.isFrozen(result)).toBe(true);
  });
});
