import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  BatteryPublicationQualityBlocker,
  BatteryPublicationQualityWarning,
} from "../../../../server/battery-publication-quality";
import type {
  ProviderProductComponentPublicationActionState,
} from "../../../../server/provider-product-component-publication-action";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
} from "../../../../server/provider-product-component-publication-evaluation";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../../../../server/provider-product-component-publication-form";
import type {
  ProviderProductMarketOfferPresentation,
} from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import {
  prepareBatteryPublicationDraft,
} from "../../../../server/provider-publication-readiness";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../../../../server/product-spec-extraction/product-spec-extractor";
import {
  createBatteryPublicationFormValues,
  createBatteryQualityAcknowledgementValue,
  hasValidatedBatteryPublicationPreview,
  type LastSuccessfulBatteryPublicationPreview,
  ProviderProductBatteryPublicationForm,
  resolveBatteryPublicationDisplayedPreview,
} from "./provider-product-battery-publication-form";

const fingerprint = `battery-quality-v1:${"a".repeat(64)}`;
const staleFingerprint = `battery-quality-v1:${"b".repeat(64)}`;

const warning = {
  code: "classification-unknown",
  severity: "warning",
  message: "La classification du produit doit être confirmée.",
  fields: [],
  details: {},
  fingerprint,
} satisfies BatteryPublicationQualityWarning;

const blocker = {
  code: "placeholder-brand",
  severity: "blocking",
  message: "La marque doit être remplacée.",
  fields: ["identity.brand"],
  details: {},
  fingerprint: null,
} satisfies BatteryPublicationQualityBlocker;

function extracted<T>(value: T, evidence: string) {
  return {
    value,
    confidence: "high" as const,
    evidence,
  };
}

const initialDraft = prepareBatteryPublicationDraft({
  providerProduct: {
    providerProductId: "provider-battery",
    reviewStatus: "approved",
    reviewedCategory: "battery",
    title: "Tattu R-Line LiPo 6S 1300mAh",
    imageUrl: "https://example.test/battery.jpg",
  },
  extraction: {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "battery",
    specifications: {
      chemistry: extracted("lipo", "LiPo"),
      cellCount: extracted(6, "6S"),
      capacityMah: extracted(1300, "1300mAh"),
    },
  },
});

const initialEvaluation = {
  category: "battery",
  draft: initialDraft,
  quality: {
    blockers: [blocker],
    warnings: [warning],
    acknowledgedWarnings: [],
    unacknowledgedWarnings: [warning],
    staleAcknowledgements: [
      {
        code: "classification-unknown",
        fingerprint: staleFingerprint,
      },
    ],
    canProceedToPublicationValidation: false,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"battery">;

const parsedForm = {
  category: "battery",
  intent: "preview",
  confirmed: false,
  executionArguments: {
    input: {
      providerProductId: "provider-battery",
      overrides: {
        brand: "Tattu",
        model: "R-Line 6S 1300",
        slug: "tattu-r-line-6s-1300",
        description: "Batterie FPV",
        imageUrl: "https://example.test/preview-battery.jpg",
        specifications: {
          chemistry: "LiPo",
          cell_count: 6,
          capacity_mah: 1300,
          continuous_discharge_c: 120,
          burst_discharge_c: 240,
          connector_type: "XT60",
          battery_weight_grams: 198.5,
        },
      },
      acknowledgedQualityWarnings: [
        {
          code: warning.code,
          fingerprint: warning.fingerprint,
        },
      ],
    },
  },
} satisfies ParsedProviderProductComponentPublicationFormFor<"battery">;

const readyDraft = prepareBatteryPublicationDraft({
  providerProduct: {
    providerProductId: "provider-battery",
    reviewStatus: "approved",
    reviewedCategory: "battery",
    title: "Tattu R-Line LiPo 6S 1300mAh",
    imageUrl: null,
  },
  extraction: null,
  overrides: parsedForm.executionArguments.input.overrides,
});

const previewEvaluation = {
  category: "battery",
  draft: readyDraft,
  quality: {
    blockers: [],
    warnings: [warning],
    acknowledgedWarnings: [warning],
    unacknowledgedWarnings: [],
    staleAcknowledgements: [],
    canProceedToPublicationValidation: true,
  },
} satisfies ProviderProductComponentPublicationEvaluationResultFor<"battery">;

const previewState = {
  kind: "validated-preview",
  category: "battery",
  parsedForm,
  evaluation: previewEvaluation,
} satisfies ProviderProductComponentPublicationActionState;

const marketOffer = {
  marketLabel: "France (FR)",
  scope: "listing" as const,
  formattedPrice: "29,90 €",
  affiliateHref: "https://affiliate.example/battery",
  affiliateDisplayValue: "https://affiliate.example/battery",
  availabilityLabel: "Disponible",
};

const action = async (
  state: ProviderProductComponentPublicationActionState,
) => state;

function render(
  state: ProviderProductComponentPublicationActionState = { kind: "idle" },
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"battery"> =
      initialEvaluation,
  offer: ProviderProductMarketOfferPresentation = marketOffer,
) {
  return renderToStaticMarkup(
    <ProviderProductBatteryPublicationForm
      action={action}
      initialState={state}
      initialEvaluation={evaluation}
      marketOffer={offer}
    />,
  );
}

function visibleText(html: string) {
  return html
    .replace(/<textarea[^>]*>.*?<\/textarea>/g, "")
    .replace(/<input[^>]*>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

describe("ProviderProductBatteryPublicationForm", () => {
  it("renders the exact identity and battery specification fields", () => {
    const html = render();

    for (const name of [
      "brand",
      "model",
      "slug",
      "description",
      "imageUrl",
      "chemistry",
      "cell_count",
      "capacity_mah",
      "continuous_discharge_c",
      "burst_discharge_c",
      "connector_type",
      "battery_weight_grams",
    ]) {
      expect(html).toContain(`name="${name}"`);
    }
  });

  it("renders the French labels and visible units", () => {
    const text = visibleText(render());

    for (const label of [
      "Chimie",
      "Nombre de cellules",
      "Capacité",
      "Taux de décharge continu",
      "Taux de décharge en pointe",
      "Connecteur",
      "Poids",
      " S ",
      "mAh",
    ]) {
      expect(text).toContain(label);
    }
  });

  it("uses positive numeric controls with integer cell and capacity steps", () => {
    const html = render();

    expect(html).toMatch(
      /<input(?=[^>]*name="cell_count")(?=[^>]*type="number")(?=[^>]*min="1")(?=[^>]*step="1")/,
    );
    expect(html).toMatch(
      /<input(?=[^>]*name="capacity_mah")(?=[^>]*min="1")(?=[^>]*step="1")/,
    );
    expect(html).toMatch(
      /<input(?=[^>]*name="battery_weight_grams")(?=[^>]*min="0.01")(?=[^>]*step="any")/,
    );
  });

  it("prefills the three extracted specs and leaves four manual specs empty", () => {
    const html = render();

    expect(html).toMatch(
      /<input(?=[^>]*name="chemistry")(?=[^>]*type="text")(?=[^>]*value="LiPo")/,
    );
    expect(html).toMatch(/name="cell_count"[^>]*value="6"/);
    expect(html).toMatch(/name="capacity_mah"[^>]*value="1300"/);

    for (const name of [
      "continuous_discharge_c",
      "burst_discharge_c",
      "connector_type",
      "battery_weight_grams",
    ]) {
      expect(html).toMatch(new RegExp(`name="${name}"[^>]*value=""`));
    }
  });

  it("keeps scan suggestions on public identity fields only", () => {
    const text = visibleText(render());

    expect(text).toContain("Prérempli par le scan — à vérifier");
    expect(text).toContain(
      "Suggestion : Tattu R-Line LiPo 6S 1300mAh",
    );
    expect(text).not.toContain("Suggestion : LiPo");
    expect(text).toContain("Données techniques publiées");
    expect(text).toContain("Chimie LiPo");
    expect(render()).toContain('value="preview"');
  });

  it("uses preview values before the initial draft", () => {
    const values = createBatteryPublicationFormValues(
      previewState,
      initialDraft,
    );

    expect(values.brand).toBe("Tattu");
    expect(values.continuous_discharge_c).toBe("120");
    expect(values.battery_weight_grams).toBe("198.5");
  });

  it("renders slug help and a modifiable slug input", () => {
    const html = render();

    expect(html).toContain(
      "Le slug est l’identifiant lisible utilisé dans l’adresse publique du composant. Il doit être unique.",
    );
    expect(html).toMatch(/name="slug"[^>]*value="tattu-r-line-lipo-6s-1300mah"/);
    expect(html).not.toMatch(/name="slug"[^>]*readonly/);
  });

  it("renders image preview and empty image states", () => {
    expect(render()).toContain("Aperçu de l&#x27;image de la batterie");

    const withoutImage = {
      ...initialEvaluation,
      draft: {
        ...initialEvaluation.draft,
        identity: {
          ...initialEvaluation.draft.identity,
          imageUrl: { status: "missing", source: "missing" } as const,
        },
      },
    } satisfies ProviderProductComponentPublicationEvaluationResultFor<"battery">;

    expect(visibleText(render({ kind: "idle" }, withoutImage))).toContain(
      "Aucune image",
    );
  });

  it("renders readiness, blockers, warnings, and stale labels", () => {
    const text = visibleText(render());

    expect(text).toContain("Brouillon incomplet");
    expect(text).toContain("Champs manquants");
    expect(text).toContain("Variantes à vérifier");
    expect(text).toContain("La marque doit être remplacée.");
    expect(text).toContain(
      "La classification du produit doit être confirmée.",
    );
    expect(text).toContain("Reconnaissances devenues obsolètes");
    expect(text).not.toContain(staleFingerprint);
  });

  it("submits exact fingerprinted acknowledgements without visible fingerprints", () => {
    const html = render();
    const encoded = createBatteryQualityAcknowledgementValue(warning)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;");

    expect(html).toContain(`value="${encoded}"`);
    expect(visibleText(html)).not.toContain(fingerprint);
    expect(html).not.toContain(`value="${warning.code}"`);
  });

  it("keeps only an exact current acknowledgement checked", () => {
    expect(render(previewState, previewEvaluation)).toMatch(
      /name="qualityWarningAcknowledgement"[^>]*checked/,
    );
    expect(render()).not.toMatch(
      /name="qualityWarningAcknowledgement"[^>]*checked/,
    );
  });

  it("requires a current validated preview before publication", () => {
    const lastSuccessfulPreview = {
      evaluation: previewEvaluation,
      parsedForm,
    } satisfies LastSuccessfulBatteryPublicationPreview;

    expect(
      hasValidatedBatteryPublicationPreview({
        state: { kind: "idle" },
        lastSuccessfulPreview: null,
        previewIsCurrent: true,
      }),
    ).toBe(false);
    expect(
      hasValidatedBatteryPublicationPreview({
        state: previewState,
        lastSuccessfulPreview: null,
        previewIsCurrent: true,
      }),
    ).toBe(true);
    expect(
      hasValidatedBatteryPublicationPreview({
        state: { kind: "error", code: "publication-failed", message: "Erreur.", issues: [] },
        lastSuccessfulPreview,
        previewIsCurrent: true,
      }),
    ).toBe(true);
    expect(
      hasValidatedBatteryPublicationPreview({
        state: previewState,
        lastSuccessfulPreview,
        previewIsCurrent: false,
      }),
    ).toBe(false);
  });

  it("disables publish before preview and enables a current publishable preview", () => {
    expect(render()).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")(?=[^>]*disabled="")/,
    );
    expect(render(previewState, previewEvaluation)).not.toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")(?=[^>]*disabled="")/,
    );
  });

  it("preserves the last successful preview after an error by identity", () => {
    const errorState = {
      kind: "error",
      category: "battery",
      code: "publication-failed",
      message: "Publication impossible.",
      issues: [],
    } satisfies ProviderProductComponentPublicationActionState;
    const remembered = {
      evaluation: previewEvaluation,
      parsedForm,
    } satisfies LastSuccessfulBatteryPublicationPreview;
    const displayed = resolveBatteryPublicationDisplayedPreview({
      state: errorState,
      lastSuccessfulPreview: remembered,
      initialEvaluation,
    });

    expect(displayed.evaluation).toBe(previewEvaluation);
    expect(displayed.parsedForm).toBe(parsedForm);
  });

  it("renders the supplier offer and its unavailable fallback without form fields", () => {
    const available = render();
    const unavailable = render(
      { kind: "idle" },
      initialEvaluation,
      {
        marketLabel: "France (FR)",
        scope: "listing",
        formattedPrice: "Prix indisponible",
        affiliateHref: null,
        affiliateDisplayValue: null,
        availabilityLabel: "Disponibilité inconnue",
      },
    );

    expect(available).toContain("Offre fournisseur");
    expect(available).toContain("29,90 €");
    expect(available).toContain("https://affiliate.example/battery");
    expect(unavailable).toContain("Prix indisponible");
    expect(unavailable).toContain(
      "Lien affilié indisponible pour ce marché",
    );
    expect(available).not.toMatch(
      /name="(?:price|currency|affiliateUrl|productUrl|market)"/,
    );
  });

  it("does not expose server-bound or out-of-scope fields in FormData", () => {
    const html = render();

    for (const name of [
      "category",
      "providerProductId",
      "price",
      "affiliateUrl",
      "marketOffer",
      "note",
    ]) {
      expect(html).not.toContain(`name="${name}"`);
    }
  });

  it("uses exact preview, publish, and confirmation submitters", () => {
    const html = render();

    expect(html).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="preview")/,
    );
    expect(html).toMatch(
      /<button(?=[^>]*name="intent")(?=[^>]*value="publish")/,
    );
    expect(html).toMatch(
      /<input(?=[^>]*name="confirmPublication")(?=[^>]*type="checkbox")(?=[^>]*value="on")/,
    );
    expect(html).not.toMatch(/name="confirmPublication"[^>]*checked/);
  });

  it("shows generic preview feedback and server-derived success link", () => {
    expect(render(previewState, previewEvaluation)).toContain(
      "Formulaire validé",
    );

    const published = render({
      kind: "published",
      category: "battery",
      result: {
        providerProductId: "provider-battery",
        publicComponentId: "component-battery",
        publicationId: "publication-battery",
        category: "battery",
        slug: "slug-retourne-par-le-serveur",
        publicationStatus: "published",
        componentCatalogStatus: "active",
        acknowledgedWarningCodes: [],
        changed: true,
      },
    });

    expect(published).toContain("Publication enregistrée");
    expect(published).toContain(
      'href="/builder/components/battery/slug-retourne-par-le-serveur"',
    );
    expect(published).not.toContain("<form");
  });
});
