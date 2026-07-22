import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  ProviderProductComponentPublicationWithdrawalActionState,
} from "../../../../server/provider-product-component-publication-withdrawal-action";
import {
  isProviderProductComponentPublicationWithdrawalSubmitDisabled,
  preserveProviderProductComponentPublicationWithdrawalFormState,
  ProviderProductComponentPublicationWithdrawalForm,
  providerProductComponentPublicationWithdrawalSubmitLabel,
} from "./provider-product-component-publication-withdrawal-form";

const action = async (
  state: ProviderProductComponentPublicationWithdrawalActionState,
) => state;

function render(
  initialState: ProviderProductComponentPublicationWithdrawalActionState = {
    kind: "idle",
  },
) {
  return renderCategory("frame", initialState);
}

function renderCategory(
  category:
    | "battery"
    | "esc"
    | "flight-controller"
    | "frame"
    | "motor"
    | "propeller",
  initialState: ProviderProductComponentPublicationWithdrawalActionState = {
    kind: "idle",
  },
) {
  const slug = `${category}-publique`;

  return renderToStaticMarkup(
    <ProviderProductComponentPublicationWithdrawalForm
      action={action}
      category={category}
      publicComponentSlug={slug}
      publicComponentHref={`/builder/components/${category}/${slug}`}
      initialState={initialState}
    />,
  );
}

describe("generic component publication withdrawal form", () => {
  it.each([
    {
      reasonCode: "",
      confirmed: true,
      pending: false,
      expected: true,
    },
    {
      reasonCode: "   ",
      confirmed: true,
      pending: false,
      expected: true,
    },
    {
      reasonCode: "test-data",
      confirmed: false,
      pending: false,
      expected: true,
    },
    {
      reasonCode: "test-data",
      confirmed: true,
      pending: true,
      expected: true,
    },
    {
      reasonCode: "test-data",
      confirmed: true,
      pending: false,
      expected: false,
    },
    {
      reasonCode: "test-data",
      confirmed: true,
      pending: null,
      expected: false,
    },
    {
      reasonCode: "test-data",
      confirmed: true,
      pending: undefined,
      expected: false,
    },
  ])(
    "returns $expected for reasonCode=$reasonCode, confirmed=$confirmed, pending=$pending",
    ({ reasonCode, confirmed, pending, expected }) => {
      const result =
        isProviderProductComponentPublicationWithdrawalSubmitDisabled({
          reasonCode,
          confirmed,
          pending,
        });

      expect(result).toBe(expected);
      expect(typeof result).toBe("boolean");
    },
  );

  it("prevents React action reset from clearing controlled form values", () => {
    const preventDefault = vi.fn();

    preserveProviderProductComponentPublicationWithdrawalFormState({
      preventDefault,
    });

    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("does not submit a client-controlled category", () => {
    expect(render()).not.toMatch(/name="category"/);
  });

  it("does not submit a client-controlled providerProductId", () => {
    expect(render()).not.toMatch(/name="providerProductId"/);
  });

  it("leaves withdrawal confirmation unchecked by default", () => {
    expect(render()).not.toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*checked)/,
    );
  });

  it("uses the exact historical confirmation field and value", () => {
    expect(render()).toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*type="checkbox")(?=[^>]*value="on")/,
    );
  });

  it("provides a visible pending label", () => {
    expect(providerProductComponentPublicationWithdrawalSubmitLabel(true)).toBe(
      "Retrait en cours",
    );
    expect(render()).toContain("Retirer la publication");
  });

  it("renders only the safe error state message", () => {
    const html = render({
      kind: "error",
      category: "frame",
      code: "withdrawal-failed",
      message: "Retrait du composant impossible pour le moment.",
    });

    expect(html).toContain("Retrait du composant impossible pour le moment.");
    expect(html).toContain('role="alert"');
  });

  it("renders a visible withdrawal success", () => {
    const html = render({
      kind: "withdrawn",
      category: "frame",
      result: {
        providerProductId: "provider-frame",
        publicationId: "publication-frame",
        publicComponentId: "component-frame",
        category: "frame",
        publicationStatus: "withdrawn",
        componentCatalogStatus: "withdrawn",
        reasonCode: "incorrect-data",
        changed: true,
        withdrawnAt: new Date("2026-07-20T10:00:00.000Z"),
      },
    });

    expect(html).toContain("Publication retirée");
    expect(html).toContain("Le composant public a été désactivé");
  });

  it("hides the form and public link after withdrawal success", () => {
    const html = render({
      kind: "withdrawn",
      category: "frame",
      result: {
        providerProductId: "provider-frame",
        publicationId: "publication-frame",
        publicComponentId: "component-frame",
        category: "frame",
        publicationStatus: "withdrawn",
        componentCatalogStatus: "withdrawn",
        reasonCode: "incorrect-data",
        changed: true,
        withdrawnAt: new Date("2026-07-20T10:00:00.000Z"),
      },
    });

    expect(html).not.toContain("<form");
    expect(html).not.toContain("Voir le composant public");
  });
});

describe("generic battery publication withdrawal variant", () => {
  it("renders the battery title, canonical reasons, and confirmation", () => {
    const html = renderCategory("battery");

    expect(html).toContain("Retirer cette batterie du catalogue");
    expect(html).toContain("Cette batterie est active dans le catalogue public.");
    expect(html).toMatch(/<select[^>]*name="reasonCode"[^>]*required/);
    for (const reason of [
      "incorrect-data",
      "duplicate",
      "discontinued",
      "test-data",
      "other",
    ]) {
      expect(html).toContain(`<option value="${reason}">`);
    }
    expect(html).toContain(
      "Je confirme le retrait de cette batterie du catalogue public.",
    );
    expect(html).toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*value="on")/,
    );
  });

  it("submits only reasonCode and confirmWithdrawal", () => {
    const html = renderCategory("battery");
    const formFieldNames = [...html.matchAll(/\sname="([^"]+)"/g)].map(
      (match) => match[1],
    );

    expect(formFieldNames).toEqual(["reasonCode", "confirmWithdrawal"]);
    expect(html).not.toContain('name="note"');
    expect(html).not.toMatch(
      /name="(?:price|currency|market|availability|affiliateUrl|providerProductId|publicationId|publicComponentId|slug)"/,
    );
  });

  it("renders only the safe battery error feedback", () => {
    const html = renderCategory("battery", {
      kind: "error",
      category: "battery",
      code: "repository-error",
      message: "Retrait du composant impossible pour le moment.",
    });

    expect(html).toContain("Retrait du composant impossible pour le moment.");
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("DATABASE_URL");
  });

  it("hides the form after changed and unchanged battery success", () => {
    for (const changed of [true, false]) {
      const html = renderCategory("battery", {
        kind: "withdrawn",
        category: "battery",
        result: {
          providerProductId: "provider-battery",
          publicationId: "publication-battery",
          publicComponentId: "component-battery",
          category: "battery",
          publicationStatus: "withdrawn",
          componentCatalogStatus: "withdrawn",
          reasonCode: "incorrect-data",
          changed,
          withdrawnAt: new Date("2026-07-21T10:00:00.000Z"),
        },
      });

      expect(html).toContain("Publication retirée");
      expect(html).toContain("Le composant public a été désactivé");
      expect(html).not.toContain("<form");
      expect(html).not.toContain("Voir le composant public");
    }
  });
});

describe("generic esc publication withdrawal variant", () => {
  it("renders the esc texts and the five shared reasons", () => {
    const html = renderCategory("esc");

    expect(html).toContain("Retirer cet ESC du catalogue");
    expect(html).toContain("Cet ESC est actif dans le catalogue public.");
    expect(html).toContain("Je confirme le retrait de cet ESC du catalogue public.");
    expect(html).toContain("Retirer l’ESC");
    expect(html).toMatch(/<select[^>]*name="reasonCode"[^>]*required/);

    for (const [reason, label] of [
      ["incorrect-data", "Données incorrectes"],
      ["duplicate", "Composant en doublon"],
      ["discontinued", "Produit ou référence abandonné"],
      ["test-data", "Donnée de test ou de démonstration"],
      ["other", "Autre raison interne"],
    ]) {
      expect(html).toContain(`<option value="${reason}">${label}</option>`);
    }
  });

  it("submits only reasonCode and confirmWithdrawal", () => {
    const html = renderCategory("esc");
    const formFieldNames = [...html.matchAll(/\sname="([^"]+)"/g)].map(
      (match) => match[1],
    );

    expect(formFieldNames).toEqual(["reasonCode", "confirmWithdrawal"]);
    expect(html).not.toMatch(
      /name="(?:note|category|providerProductId|publicationId|publicComponentId|slug|price|currency|market|availability|affiliateUrl|status)"/,
    );
  });

  it("renders only the safe esc error feedback", () => {
    const html = renderCategory("esc", {
      kind: "error",
      category: "esc",
      code: "repository-error",
      message: "Retrait du composant impossible pour le moment.",
    });

    expect(html).toContain("Retrait du composant impossible pour le moment.");
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("DATABASE_URL");
    expect(html).toContain("<form");
  });

  it("hides the form and public link after changed and unchanged success", () => {
    for (const changed of [true, false]) {
      const html = renderCategory("esc", {
        kind: "withdrawn",
        category: "esc",
        result: {
          providerProductId: "provider-esc",
          publicationId: "publication-esc",
          publicComponentId: "component-esc",
          category: "esc",
          publicationStatus: "withdrawn",
          componentCatalogStatus: "withdrawn",
          reasonCode: "incorrect-data",
          changed,
          withdrawnAt: new Date("2026-07-22T10:00:00.000Z"),
        },
      });

      expect(html).toContain("Publication retirée");
      expect(html).toContain("Le composant public a été désactivé");
      expect(html).not.toContain("<form");
      expect(html).not.toContain("Voir le composant public");
    }
  });
});

describe("generic flight controller publication withdrawal variant", () => {
  it("renders the flight controller texts and five shared reasons", () => {
    const html = renderCategory("flight-controller");

    expect(html).toContain("Retirer ce contrôleur de vol du catalogue");
    expect(html).toContain(
      "Ce contrôleur de vol est actif dans le catalogue public.",
    );
    expect(html).toContain(
      "Je confirme le retrait de ce contrôleur de vol du catalogue public.",
    );
    expect(html).toContain("Retirer le contrôleur de vol");
    expect(html).toContain("Aucune donnée ne sera supprimée physiquement.");
    expect(html).toMatch(/<select[^>]*name="reasonCode"[^>]*required/);

    for (const [reason, label] of [
      ["incorrect-data", "Données incorrectes"],
      ["duplicate", "Composant en doublon"],
      ["discontinued", "Produit ou référence abandonné"],
      ["test-data", "Donnée de test ou de démonstration"],
      ["other", "Autre raison interne"],
    ]) {
      expect(html).toContain(`<option value="${reason}">${label}</option>`);
    }
  });

  it("submits only reasonCode and confirmWithdrawal", () => {
    const html = renderCategory("flight-controller");
    const formFieldNames = [...html.matchAll(/\sname="([^"]+)"/g)].map(
      (match) => match[1],
    );

    expect(formFieldNames).toEqual(["reasonCode", "confirmWithdrawal"]);
    expect(html).not.toMatch(
      /name="(?:note|category|providerProductId|publicationId|publicComponentId|slug|publicationStatus|catalogStatus|withdrawnAt|price|currency|market|offer|availability|affiliateUrl|status)"/,
    );
  });

  it("requires a reason and explicit confirmation before submission", () => {
    const html = renderCategory("flight-controller");

    expect(html).toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*value="on")(?=[^>]*type="checkbox")/,
    );
    expect(html).not.toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*checked)/,
    );
    expect(html).toMatch(
      /<button(?=[^>]*type="submit")(?=[^>]*disabled)/,
    );
  });

  it("renders only safe error feedback and keeps the form usable", () => {
    const html = renderCategory("flight-controller", {
      kind: "error",
      category: "flight-controller",
      code: "repository-error",
      message: "Retrait du composant impossible pour le moment.",
    });

    expect(html).toContain("Retrait du composant impossible pour le moment.");
    expect(html).toContain('role="alert"');
    expect(html).toContain("<form");
    expect(html).not.toContain("DATABASE_URL");
  });

  it("hides the form and active public link after changed and unchanged success", () => {
    for (const changed of [true, false]) {
      const html = renderCategory("flight-controller", {
        kind: "withdrawn",
        category: "flight-controller",
        result: {
          providerProductId: "provider-flight-controller",
          publicationId: "publication-flight-controller",
          publicComponentId: "component-flight-controller",
          category: "flight-controller",
          publicationStatus: "withdrawn",
          componentCatalogStatus: "withdrawn",
          reasonCode: "incorrect-data",
          changed,
          withdrawnAt: new Date("2026-07-22T10:00:00.000Z"),
        },
      });

      expect(html).toContain("Publication retirée");
      expect(html).toContain("Le composant public a été désactivé");
      expect(html).not.toContain("<form");
      expect(html).not.toContain("Voir le composant public");
      expect(html).not.toContain("publication-flight-controller");
    }
  });
});

describe("generic motor publication withdrawal variant", () => {
  it("renders the historical motor withdrawal title", () => {
    expect(renderCategory("motor")).toContain(
      "Retirer ce moteur du catalogue",
    );
  });

  it("renders the structured motor withdrawal reason", () => {
    const html = renderCategory("motor");

    expect(html).toContain("Motif structuré");
    expect(html).toMatch(/<select[^>]*name="reasonCode"[^>]*required/);
  });

  it("renders the optional internal motor note", () => {
    const html = renderCategory("motor");

    expect(html).toContain("Note interne optionnelle");
    expect(html).toMatch(/<textarea[^>]*id="motor-withdrawal-note"/);
  });

  it("uses the exact motor note FormData name", () => {
    expect(renderCategory("motor")).toMatch(
      /<textarea[^>]*name="note"/,
    );
  });

  it("limits the motor note to 2000 characters", () => {
    expect(renderCategory("motor")).toMatch(
      /<textarea[^>]*maxLength="2000"/,
    );
  });

  it("renders the historical motor confirmation", () => {
    expect(renderCategory("motor")).toContain(
      "Je confirme le retrait immédiat de ce moteur du catalogue public.",
    );
  });

  it("leaves the motor confirmation unchecked by default", () => {
    expect(renderCategory("motor")).not.toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*checked)/,
    );
  });

  it("does not submit motor category through FormData", () => {
    expect(renderCategory("motor")).not.toContain('name="category"');
  });

  it("does not submit motor providerProductId through FormData", () => {
    expect(renderCategory("motor")).not.toContain(
      'name="providerProductId"',
    );
  });

  it("does not render internal publication identifiers", () => {
    const html = renderCategory("motor");

    expect(html).not.toContain("publicationId");
    expect(html).not.toContain("publicComponentId");
    expect(html).not.toContain("providerProductId");
  });
});

describe("generic frame and motor withdrawal contracts", () => {
  it("does not render a note in the frame variant", () => {
    expect(renderCategory("frame")).not.toMatch(
      /<textarea[^>]*name="note"/,
    );
  });

  it("keeps the frame withdrawal title", () => {
    expect(renderCategory("frame")).toContain("Retirer la publication");
  });

  it("keeps the frame structured reason", () => {
    expect(renderCategory("frame")).toMatch(
      /<select[^>]*name="reasonCode"[^>]*required/,
    );
  });

  it("keeps the frame confirmation contract", () => {
    const html = renderCategory("frame");

    expect(html).toContain(
      "Je confirme le retrait immédiat de cette publication du catalogue public.",
    );
    expect(html).toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*value="on")/,
    );
  });

  it("keeps every historical motor withdrawal reason", () => {
    const html = renderCategory("motor");

    for (const reason of [
      "incorrect-data",
      "duplicate",
      "discontinued",
      "test-data",
      "other",
    ]) {
      expect(html).toContain(`<option value="${reason}">`);
    }
  });

  it("keeps the historical motor confirmation wording", () => {
    expect(renderCategory("motor")).toContain(
      "Je confirme le retrait immédiat de ce moteur du catalogue public.",
    );
  });

  it("keeps the published motor card before the withdrawal form", () => {
    const html = renderCategory("motor");

    expect(html.indexOf("Composant publié")).toBeLessThan(
      html.indexOf("<form"),
    );
    expect(html).toContain("Ce moteur est actif dans le catalogue public.");
  });

  it("keeps the motor public link before withdrawal", () => {
    const html = renderCategory("motor");

    expect(html).toContain(
      'href="/builder/components/motor/motor-publique"',
    );
    expect(html).toContain("Voir le composant public");
  });
});

describe("generic withdrawal states and frame non-regression", () => {
  it("keeps the generic pending state", () => {
    expect(providerProductComponentPublicationWithdrawalSubmitLabel(true)).toBe(
      "Retrait en cours",
    );
  });

  it("renders generic motor withdrawal success without a second form", () => {
    const html = renderCategory("motor", {
      kind: "withdrawn",
      category: "motor",
      result: {
        providerProductId: "provider-motor",
        publicationId: "publication-motor",
        publicComponentId: "component-motor",
        category: "motor",
        publicationStatus: "withdrawn",
        componentCatalogStatus: "withdrawn",
        reasonCode: "discontinued",
        changed: true,
        withdrawnAt: new Date("2026-07-20T12:00:00.000Z"),
      },
    });

    expect(html).toContain("Publication retirée");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Voir le composant public");
  });

  it("keeps frame on the generic withdrawal presentation", () => {
    const html = renderCategory("frame");

    expect(html).toContain("Composant publié");
    expect(html).toContain("Retirer la publication");
  });

  it("keeps every note control out of the frame form", () => {
    const html = renderCategory("frame");

    expect(html).not.toContain("Note interne optionnelle");
    expect(html).not.toContain('name="note"');
  });
});

describe("generic propeller publication withdrawal variant", () => {
  it("renders the exact historical propeller withdrawal title", () => {
    expect(renderCategory("propeller")).toContain("Retirer du catalogue");
  });

  it("renders the exact historical propeller explanation", () => {
    expect(renderCategory("propeller")).toContain(
      "Le composant ne sera plus visible ni sélectionnable dans le catalogue public. Les données et l&#x27;historique seront conservés.",
    );
  });

  it("renders the required propeller withdrawal reason", () => {
    expect(renderCategory("propeller")).toMatch(
      /<select[^>]*name="reasonCode"[^>]*required/,
    );
  });

  it("keeps every historical propeller withdrawal reason", () => {
    const html = renderCategory("propeller");

    for (const reason of [
      "incorrect-data",
      "duplicate",
      "discontinued",
      "test-data",
      "other",
    ]) {
      expect(html).toContain(`<option value="${reason}">`);
    }
  });

  it("renders the exact propeller withdrawal confirmation", () => {
    const html = renderCategory("propeller");

    expect(html).toContain(
      "Je confirme le retrait immédiat de ce composant du catalogue public.",
    );
    expect(html).toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*value="on")/,
    );
  });

  it("leaves the propeller confirmation unchecked by default", () => {
    expect(renderCategory("propeller")).not.toMatch(
      /<input(?=[^>]*name="confirmWithdrawal")(?=[^>]*checked)/,
    );
  });

  it("does not render the motor note for propeller", () => {
    const html = renderCategory("propeller");

    expect(html).not.toContain("Note interne optionnelle");
    expect(html).not.toMatch(/<textarea[^>]*name="note"/);
  });

  it("does not submit technical identifiers for propeller", () => {
    const html = renderCategory("propeller");

    expect(html).not.toContain('name="category"');
    expect(html).not.toContain('name="providerProductId"');
    expect(html).not.toContain('name="publicationId"');
    expect(html).not.toContain('name="publicComponentId"');
  });
});

describe("generic propeller states and existing variant non-regression", () => {
  it("keeps the generic pending label for propeller", () => {
    expect(providerProductComponentPublicationWithdrawalSubmitLabel(true)).toBe(
      "Retrait en cours",
    );
    expect(renderCategory("propeller")).toContain("Retirer du catalogue");
  });

  it("renders withdrawn propeller success without form or public link", () => {
    const html = renderCategory("propeller", {
      kind: "withdrawn",
      category: "propeller",
      result: {
        providerProductId: "provider-propeller",
        publicationId: "publication-propeller",
        publicComponentId: "component-propeller",
        publicationStatus: "withdrawn",
        catalogStatus: "withdrawn",
        changed: true,
      },
    });

    expect(html).toContain("Publication retirée");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Voir le composant public");
  });

  it("keeps frame on the generic withdrawal form", () => {
    expect(renderCategory("frame")).toContain("Retirer la publication");
  });

  it("keeps the frame form free of notes", () => {
    expect(renderCategory("frame")).not.toMatch(
      /<textarea[^>]*name="note"/,
    );
  });

  it("keeps motor on the generic withdrawal form", () => {
    expect(renderCategory("motor")).toContain(
      "Retirer ce moteur du catalogue",
    );
  });

  it("keeps the optional motor note", () => {
    expect(renderCategory("motor")).toContain("Note interne optionnelle");
  });

  it("keeps the exact motor note FormData name", () => {
    expect(renderCategory("motor")).toMatch(
      /<textarea[^>]*name="note"/,
    );
  });

  it("keeps the motor note length limit", () => {
    expect(renderCategory("motor")).toMatch(
      /<textarea[^>]*maxLength="2000"/,
    );
  });
});
