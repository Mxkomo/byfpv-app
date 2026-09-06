import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => createElement("a", props),
}));
vi.mock("next-intl", async () => {
  const messages = (await import("../../../../messages/fr.json"))
    .default as Record<string, unknown>;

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
    useTranslations: (namespace?: string) =>
      (key: string, params?: Record<string, unknown>) => {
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
      },
  };
});

import {
  BuilderComparisonToggleButton,
  BuilderComparisonTrayContent,
} from "./builder-comparison-entrypoints";
import type {
  BuilderComparisonProduct,
  BuilderComparisonSelectionV1,
} from "./builder-comparison-selection";

const core: BuilderComparisonProduct = {
  category: "fc-esc-stack",
  slug: "core-f7-55a-stack",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
};
const mini: BuilderComparisonProduct = {
  ...core,
  slug: "mini-f7-45a-stack",
  model: "Mini F7 45A Stack",
};

function selection(componentSlugs: string[]): BuilderComparisonSelectionV1 {
  return {
    version: 1,
    category: componentSlugs.length > 0 ? "fc-esc-stack" : null,
    componentSlugs,
  };
}

describe("points d’entrée visuels du comparateur", () => {
  it("affiche un état de chargement visible avant hydratation", () => {
    const html = renderToStaticMarkup(
      <BuilderComparisonTrayContent
        isReady={false}
        selection={selection([])}
        products={[]}
        comparisonPath="/builder/compare"
        lastMessage=""
        onRemove={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    expect(html).toContain("Chargement de la comparaison…");
    expect(html).toContain('role="status"');
  });

  it("affiche Comparer puis Retirer de la comparaison sur le même CTA", () => {
    const addHtml = renderToStaticMarkup(
      <BuilderComparisonToggleButton
        isReady
        isSelected={false}
        onToggle={vi.fn()}
      />,
    );
    const removeHtml = renderToStaticMarkup(
      <BuilderComparisonToggleButton
        isReady
        isSelected
        onToggle={vi.fn()}
      />,
    );

    expect(addHtml).toContain("Ajouter à la comparaison");
    expect(addHtml).toContain('aria-pressed="false"');
    expect(removeHtml).toContain("Retirer de la comparaison");
    expect(removeHtml).toContain('aria-pressed="true"');
  });

  it("le bouton secondaire déclenche uniquement la mutation de comparaison", () => {
    const onToggle = vi.fn();
    const element = BuilderComparisonToggleButton({
      isReady: true,
      isSelected: false,
      compact: true,
      onToggle,
    });

    element.props.onClick();

    expect(element.props.children).toBe("Comparer");
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("désactive le comparateur avec un produit et affiche 1 / 4", () => {
    const html = renderToStaticMarkup(
      <BuilderComparisonTrayContent
        isReady
        selection={selection([core.slug])}
        products={[core]}
        comparisonPath="/builder/compare?category=fc-esc-stack&amp;component=core-f7-55a-stack"
        lastMessage="Produit ajouté."
        onRemove={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    expect(html).toContain("1 / 4");
    expect(html).toContain("Core F7 55A Stack");
    expect(html).toContain("<button");
    expect(html).toContain("disabled");
    expect(html).not.toContain('href="/builder/compare?');
  });

  it("active le lien avec deux produits et conserve l’ordre des slugs", () => {
    const path =
      "/builder/compare?category=fc-esc-stack&component=core-f7-55a-stack&component=mini-f7-45a-stack";
    const html = renderToStaticMarkup(
      <BuilderComparisonTrayContent
        isReady
        selection={selection([core.slug, mini.slug])}
        products={[core, mini]}
        comparisonPath={path}
        lastMessage="Mini ajoutée."
        onRemove={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    expect(html).toContain("2 / 4");
    expect(html).toContain("Core F7 55A Stack");
    expect(html).toContain("Mini F7 45A Stack");
    expect(html).toContain(
      'href="/builder/compare?category=fc-esc-stack&amp;component=core-f7-55a-stack&amp;component=mini-f7-45a-stack"',
    );
    expect(html).toContain("Vider");
    expect(html).toContain("Retirer");
    expect(html).toContain('aria-live="polite"');
  });

  it("annonce visiblement le remplacement de catégorie", () => {
    const message =
      "La sélection de comparaison précédente a été remplacée car les composants appartiennent à une autre catégorie.";
    const html = renderToStaticMarkup(
      <BuilderComparisonTrayContent
        isReady
        selection={{
          version: 1,
          category: "motor",
          componentSlugs: ["vortex-2207"],
        }}
        products={[
          {
            category: "motor",
            slug: "vortex-2207",
            brand: "ByFPV Test Lab",
            model: "Vortex 2207",
          },
        ]}
        comparisonPath="/builder/compare?category=motor&amp;component=vortex-2207"
        lastMessage={message}
        onRemove={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    expect(html).toContain(message);
    expect(html).toContain('aria-live="polite"');
  });

  it("intègre le store partagé aux cartes et aux deux types de fiches", () => {
    const sources = [
      "../builder/select/component-selection-page.tsx",
      "../builder/select/fc-esc-stack/stack-selection-page.tsx",
      "../builder/components/[category]/[slug]/page.tsx",
      "../builder/components/fc-esc-stack/[slug]/page.tsx",
    ].map((path) =>
      readFileSync(new URL(path, import.meta.url), "utf8"),
    );

    for (const source of sources) {
      expect(source).toContain("BuilderComparisonToggle");
      expect(source).not.toContain("window.localStorage");
    }

    const entrypointSource = readFileSync(
      new URL("./builder-comparison-entrypoints.tsx", import.meta.url),
      "utf8",
    );
    expect(entrypointSource).not.toContain("useBuilderSelection");
    expect(entrypointSource).not.toContain("setSelection(");
  });
});
