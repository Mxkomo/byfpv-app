import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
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

const schemaStatus = vi.hoisted(() => ({ current: null as null | { ok: false; missing: string[] } }));
vi.mock("@/server/provider-product-review/local-schema-check", () => ({
  checkLocalReviewSchema: async () => schemaStatus.current,
}));
const driftStatus = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/server/offer-matching/offer-cloud-drift-check", () => ({
  checkReviewOfferCloudDrift: async () => driftStatus.current,
}));

describe("interface visuelle Review", () => {
  it("liste au-dessus des outils les offres acceptées en local qui manquent au cloud depuis plus de 2 jours, sans les fermer", async () => {
    driftStatus.current = {
      ok: true,
      report: {
        recentCount: 0,
        drift: [
          {
            kind: "component",
            slug: "foxeer-lollipop-4-v4-mmcx",
            externalProductId: "1005011766931671",
            countryCode: "FR",
            offerScope: "variant",
            acceptedAt: new Date("2026-11-06T09:00:00Z"),
            publishedAt: new Date("2026-11-06T09:00:00Z"),
            problem: "absent",
            since: new Date("2026-11-06T09:00:00Z"),
          },
        ],
      },
    };
    const html = renderToStaticMarkup(await ReviewLayout({ children: <main>Valider cette variante</main> }));
    driftStatus.current = null;

    expect(html).toContain("1 offre acceptée en local manque au cloud depuis plus de 2 jours.");
    expect(html).toContain("foxeer-lollipop-4-v4-mmcx");
    expect(html).toContain("2026-11-06");
    expect(html).toContain("absente du cloud");
    expect(html).toContain("npm run offers:cloud-drift");
    expect(html).toContain("Valider cette variante");
  });

  it("dit quand le contrôle local ↔ cloud est impossible", async () => {
    driftStatus.current = { ok: false, error: "HTTP 503" };
    const html = renderToStaticMarkup(await ReviewLayout({ children: <main>outils</main> }));
    driftStatus.current = null;
    expect(html).toContain("Contrôle local ↔ cloud des offres impossible (HTTP 503)");
    expect(html).toContain("outils");
  });

  it("ferme les outils de revue et nomme les migrations manquantes quand la base locale est en retard", async () => {
    schemaStatus.current = { ok: false, missing: ["20260925130000_add_market_offer_missing_product_streak.sql"] };
    const html = renderToStaticMarkup(await ReviewLayout({ children: <main>Valider cette variante</main> }));
    schemaStatus.current = null;

    expect(html).toContain("Base locale en retard sur les migrations");
    expect(html).toContain("20260925130000_add_market_offer_missing_product_streak.sql");
    expect(html).toContain("npx supabase migration up --local");
    expect(html).not.toContain("Valider cette variante");
  });

  it("applique un fond ByFPV continu autour de toutes les pages Review", async () => {
    const html = renderToStaticMarkup(await ReviewLayout({ children: <main>Review</main> }));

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
          candidates={[
            {
              key: "candidate-2750",
              label: "2750KV — 4S — 2207",
              kvLabel: "2750KV",
              detailLabel: "4S · 2207",
              isSelected: false,
            },
            {
              key: "candidate-1750",
              label: "1750KV — 6S — 2207",
              kvLabel: "1750KV",
              detailLabel: "6S · 2207",
              isSelected: false,
            },
          ]}
          providerProductId="product-1"
          candidateSelectionEnabled
          resolveAction={() => undefined}
        />
        <ProviderProductHistoricalExtractionWarning visible />
      </>,
    );

    expect(html).toContain("Variantes fournisseur");
    expect(html).toContain("Plusieurs variantes techniques détectées");
    expect(html).toContain("2750KV");
    expect(html).toContain("4S · 2207");
    expect(html).toContain("1750KV");
    expect(html).toContain("6S · 2207");
    expect(html.match(/Choisir cette variante/g)).toHaveLength(2);
    expect(html).toContain('name="candidateKey"');
    expect(html).not.toContain('name="kv"');
    expect(html).toContain(
      "Extraction historique — variante fournisseur non résolue.",
    );
    expect(html.match(/role="alert"/g)).toHaveLength(2);
  });

  it("rend l'état résolu, le candidat choisi et l'annulation", () => {
    const html = renderToStaticMarkup(
      <ProviderProductVariantResolutionSummary
        visible
        statusLabel="Résolue"
        candidates={[
          {
            key: "candidate-2750",
            label: "2750KV — 4S — 2207",
            kvLabel: "2750KV",
            detailLabel: "4S · 2207",
            isSelected: false,
          },
          {
            key: "candidate-1750",
            label: "1750KV — 6S — 2207",
            kvLabel: "1750KV",
            detailLabel: "6S · 2207",
            isSelected: true,
          },
        ]}
        providerProductId="product-1"
        candidateSelectionEnabled
        resolveAction={() => undefined}
        cancelAction={() => undefined}
      />,
    );

    expect(html).toContain("Résolue");
    expect(html).toContain("Variante sélectionnée");
    expect(html).toContain("1750KV");
    expect(html).toContain("6S · 2207");
    expect(html).toContain("Annuler la résolution");
    expect(html).not.toContain("Plusieurs variantes techniques détectées");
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
