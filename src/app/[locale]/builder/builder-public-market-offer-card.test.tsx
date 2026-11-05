import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { BuilderPublicMarketOffer } from "../../../features/builder/builder-public-market-offer";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("../../../i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => createElement("a", props),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("next-intl", async () => {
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
    useLocale: () => "fr",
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

  const translate =
    (namespace?: string) => (key: string, params?: Record<string, unknown>) => {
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
    };

  return {
    getTranslations: (namespace?: string) => Promise.resolve(translate(namespace)),
    getLocale: () => Promise.resolve("fr"),
  };
});

import { BuilderPublicMarketOfferCard } from "./builder-public-market-offer-card";
import { ResultLineCard } from "./result/result-page";
import {
  ComparedComponentCard,
  type ComparisonEntryState,
} from "./compare/builder-component-comparison-page";
import type { BuilderComponentDetail } from "./builder-component-detail";

const offer: BuilderPublicMarketOffer = {
  id: "11111111-1111-4111-8111-111111111111",
  targetType: "component",
  targetId: "22222222-2222-4222-8222-222222222222",
  scope: "listing",
  provider: "aliexpress",
  market: "FR",
  currency: "EUR",
  priceCents: 1_790,
  originalPriceCents: null,
  shippingPriceCents: null,
  totalPriceCents: null,
  sellerName: null,
  availability: "in-stock",
  affiliateUrlAvailable: true,
  isActive: true,
  updatedAt: "2026-07-31T10:00:00.000Z",
};

describe("CTA des offres publiques", () => {
  it("affiche le prix français et une route sortante interne", async () => {
    const html = renderToStaticMarkup(
      await BuilderPublicMarketOfferCard({ offer }),
    );
    expect(html).toContain("17,90");
    expect(html).toContain("Livraison");
    expect(html).toContain("Non renseignée");
    expect(html).toContain(
      "/out/offer/11111111-1111-4111-8111-111111111111",
    );
    expect(html).not.toContain("https://");
    expect(html).toContain("À partir de (prix de l’annonce)");
    expect(html).toContain("celle de cette fiche peut coûter plus");
  });

  it("présente une offre de variante comme un prix exact", async () => {
    const html = renderToStaticMarkup(
      await BuilderPublicMarketOfferCard({
        offer: {
          ...offer,
          scope: "variant",
        },
      }),
    );

    expect(html).toContain("Prix de la variante");
    expect(html).not.toContain("ne constitue pas un prix exact");
  });

  it("présente un prix sans URL affiliée comme indicatif, sans CTA", async () => {
    const html = renderToStaticMarkup(
      await BuilderPublicMarketOfferCard({
        offer: { ...offer, affiliateUrlAvailable: false },
      }),
    );
    expect(html).toContain("17,90");
    expect(html).toContain("Prix indicatif, pas de lien marchand.");
    expect(html).not.toContain("Aucune offre disponible pour ce marché.");
    expect(html).not.toContain('href="/out/offer/');
  });

  it("garde « Aucune offre disponible » pour une offre sans lien ni prix", async () => {
    const html = renderToStaticMarkup(
      await BuilderPublicMarketOfferCard({
        offer: { ...offer, affiliateUrlAvailable: false, priceCents: null },
      }),
    );
    expect(html).toContain("Aucune offre disponible pour ce marché.");
    expect(html).not.toContain("Prix indicatif");
  });

  it("garde un seul CTA pour quatre moteurs et leur sous-total", () => {
    const html = renderToStaticMarkup(
      <ResultLineCard
        line={{
          slug: "motor",
          componentSlug: "test-motor",
          category: "Moteur",
          brand: "ByFPV Test Lab",
          model: "2207 1950KV",
          quantity: 4,
          unitPriceCents: 1_790,
          subtotalPriceCents: 7_160,
          priceSource: "listing",
          unitWeightGrams: 31,
          subtotalWeightGrams: 124,
        }}
        offer={offer}
      />,
    );
    expect(html).toContain("71,60");
    expect(html).toContain("À partir de (prix de l’annonce)");
    expect(html).toContain("non incluse comme prix exact");
    expect(html.match(/Voir l’offre/g)).toHaveLength(1);
  });

  it("garde le prix exact inconnu lorsqu’un moteur n’a qu’une offre d’annonce", () => {
    const html = renderToStaticMarkup(
      <ResultLineCard
        line={{
          slug: "motor",
          componentSlug: "test-motor",
          category: "Moteur",
          brand: "iFlight",
          model: "XING2 2207 1750KV",
          quantity: 4,
          unitPriceCents: null,
          subtotalPriceCents: null,
          priceSource: "unavailable",
          unitWeightGrams: 30.5,
          subtotalWeightGrams: 122,
        }}
        offer={{ ...offer, priceCents: 2_579 }}
      />,
    );

    expect(html).toContain("À partir de (prix de l’annonce)");
    expect(html).toContain("25,79");
    expect(html.match(/Prix inconnu/g)).toHaveLength(2);
    expect(html).not.toContain("103,16");
  });

  it("affiche un CTA dans une colonne du comparateur", () => {
    const detail: BuilderComponentDetail = {
      categorySlug: "motor",
      displayCategorySlug: "motor",
      categoryLabel: "Moteur",
      selectionRoute: "/builder/select/motor",
      componentId: offer.targetId,
      componentSlug: "test-motor",
      brand: "ByFPV Test Lab",
      model: "2207 1950KV",
      description: "",
      imageUrl: null,
      priceCents: 1_790,
      weightGrams: 31,
      formattedWeight: "31 g",
      specificationRows: [],
    };
    const state: ComparisonEntryState = {
      entry: { detailPath: "/builder/components/motor/test-motor" },
      isSelected: false,
      canSelect: true,
      isIncompatible: false,
      isUnavailable: false,
      messages: [],
    };
    const html = renderToStaticMarkup(
      <ComparedComponentCard
        detail={detail}
        state={state}
        onSelect={() => undefined}
        onRemove={() => undefined}
        offer={offer}
      />,
    );
    expect(html).toContain("Voir l’offre");
    expect(html).toContain("/out/offer/");
    expect(html).toContain("Prix de l’annonce fournisseur");
    expect(html).toContain("n’est pas utilisé comme prix exact");
  });
});
