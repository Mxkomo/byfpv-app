import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ProviderProductMarketOfferCard,
  type ProviderProductMarketOfferPresentation,
} from "./provider-product-market-offer-card";

const offer = {
  marketLabel: "France (FR)",
  scope: "listing",
  formattedPrice: "24,90 €",
  affiliateHref: "https://affiliate.example/offer",
  affiliateDisplayValue: "https://affiliate.example/offer",
  availabilityLabel: "Disponible",
} satisfies ProviderProductMarketOfferPresentation;

function render(
  value: ProviderProductMarketOfferPresentation = offer,
) {
  return renderToStaticMarkup(
    <form>
      <ProviderProductMarketOfferCard offer={value} />
    </form>,
  );
}

describe("ProviderProductMarketOfferCard", () => {
  it("always renders the supplier offer card", () => {
    expect(render()).toContain("Offre fournisseur");
  });

  it("displays the active market", () => {
    expect(render()).toContain("France (FR)");
  });

  it("displays the formatted market price", () => {
    const html = render();

    expect(html).toContain("24,90");
    expect(html).toContain("Prix de l’annonce");
    expect(html).toContain("ne prouve pas le prix d’une variante");
  });

  it("renders the exact affiliate link", () => {
    expect(render()).toContain(
      'href="https://affiliate.example/offer"',
    );
  });

  it("shows the readable affiliate URL internally", () => {
    expect(render()).toContain("https://affiliate.example/offer");
  });

  it("explicitly displays a missing price", () => {
    expect(
      render({ ...offer, formattedPrice: "Prix indisponible" }),
    ).toContain("Prix indisponible");
  });

  it("explicitly displays a missing affiliate link without an empty anchor", () => {
    const html = render({
      ...offer,
      affiliateHref: null,
      affiliateDisplayValue: null,
    });

    expect(html).toContain(
      "Lien affilié indisponible pour ce marché",
    );
    expect(html).not.toContain("<a ");
  });

  it("adds no offer data to FormData", () => {
    const html = render();

    expect(html).not.toMatch(
      /name="(?:price|affiliateUrl|affiliate_url|productUrl|product_url)"/,
    );
  });
});
