import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ReviewLayout from "./layout";
import {
  ProviderProductHistoricalExtractionWarning,
  ProviderProductVariantResolutionSummary,
} from "./provider-product-variant-resolution-summary";
import {
  ReviewEmptyState,
  ReviewMetric,
  ReviewPanel,
  ReviewStatusBadge,
} from "./review-ui-components";

describe("interface visuelle Review", () => {
  it("applique un fond ByFPV continu autour de toutes les pages Review", () => {
    const html = renderToStaticMarkup(
      <ReviewLayout>
        <main>Review</main>
      </ReviewLayout>,
    );

    expect(html).toContain('data-testid="review-layout-surface"');
    expect(html).toContain("byfpv-builder-page");
    expect(html).toContain("bg-[var(--byfpv-bg)]");
    expect(html).not.toContain("bg-white");
  });

  it("rend le statut pending avec le badge sémantique partagé", () => {
    const html = renderToStaticMarkup(<ReviewStatusBadge status="pending" />);

    expect(html).toContain("En attente");
    expect(html).toContain('data-review-status="pending"');
    expect(html).toContain("--byfpv-accent");
  });

  it("rend l'ambiguïté, ses deux candidats et l'alerte historique", () => {
    const html = renderToStaticMarkup(
      <>
        <ProviderProductVariantResolutionSummary
          visible
          statusLabel="Ambiguë"
          candidateLabels={[
            "2750KV — 4S — 2207",
            "1750KV — 6S — 2207",
          ]}
        />
        <ProviderProductHistoricalExtractionWarning visible />
      </>,
    );

    expect(html).toContain("Variantes fournisseur");
    expect(html).toContain("Plusieurs variantes techniques détectées");
    expect(html).toContain("2750KV — 4S — 2207");
    expect(html).toContain("1750KV — 6S — 2207");
    expect(html).toContain(
      "Extraction historique — variante fournisseur non résolue.",
    );
    expect(html.match(/role="alert"/g)).toHaveLength(2);
  });

  it("conserve des panneaux et empty states lisibles sans surface blanche", () => {
    const html = renderToStaticMarkup(
      <ReviewPanel>
        <dl>
          <ReviewMetric label="Classification" value="motor" />
          <ReviewMetric label="Offre du marché" value="25,79 €" emphasized />
        </dl>
        <ReviewEmptyState>
          Aucune décision de revue enregistrée.
        </ReviewEmptyState>
      </ReviewPanel>,
    );

    expect(html).toContain("Classification");
    expect(html).toContain("motor");
    expect(html).toContain("25,79 €");
    expect(html).toContain("Aucune décision de revue enregistrée.");
    expect(html).toContain("bg-[var(--byfpv-surface)]");
    expect(html).not.toContain("bg-white");
  });

  it("structure la fiche en contenu principal et panneau d'action responsive", () => {
    const source = readFileSync(
      new URL("./[providerProductId]/page.tsx", import.meta.url),
      "utf8",
    );

    expect(source).toContain(
      "lg:grid-cols-[minmax(0,7fr)_minmax(300px,3fr)]",
    );
    expect(source).toContain("lg:sticky lg:top-6");
    expect(source).toContain("Action de revue");
    expect(source).toContain("Approuver");
    expect(source).toContain("Rejeter");
    expect(source).toContain("Remettre en attente");
    expect(source).toContain("Offre du marché");
    expect(source).not.toContain("bg-white");
  });

  it("applique la même direction visuelle à la file de revue", () => {
    const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

    expect(source).toContain("max-w-[1400px]");
    expect(source).toContain("ReviewStatusBadge");
    expect(source).toContain("item.marketOffer.priceLabel");
    expect(source).toContain("Ouvrir la fiche");
    expect(source).not.toContain("bg-white");
  });
});
