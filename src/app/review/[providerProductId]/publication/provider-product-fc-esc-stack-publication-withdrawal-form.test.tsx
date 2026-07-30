import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProviderProductFcEscStackPublicationWithdrawalActionResult } from "@/server/provider-product-review/provider-product-fc-esc-stack-publication-withdrawal-action-types";
import { ProviderProductFcEscStackPublicationWithdrawalForm } from "./provider-product-fc-esc-stack-publication-withdrawal-form";

type WithdrawalAction = (
  formData: FormData,
) => Promise<ProviderProductFcEscStackPublicationWithdrawalActionResult>;

const action = vi.fn<WithdrawalAction>();
action.mockResolvedValue({
  ok: false,
  code: "withdrawal-failed",
  message: "Échec synthétique.",
  issues: [],
});

function render() {
  return renderToStaticMarkup(
    <ProviderProductFcEscStackPublicationWithdrawalForm
      action={action}
      providerProductId="provider-stack-1"
    />,
  );
}

beforeEach(() => {
  action.mockClear();
});

afterEach(() => {
  expect(action).not.toHaveBeenCalled();
});

describe("FC ESC Stack publication withdrawal form", () => {
  it("submits only the authoritative provider product identity and transport fields", () => {
    const html = render();

    expect(html).toContain(
      '<input type="hidden" name="providerProductId" value="provider-stack-1"',
    );
    expect(html).toContain('name="reasonCode"');
    expect(html).toContain('name="note"');
    expect(html).not.toContain('name="publicBundleId"');
    expect(html).not.toContain('name="publicationId"');
  });

  it("renders every canonical withdrawal reason with a human label", () => {
    const html = render();

    expect(html).toContain('value="incorrect-data"');
    expect(html).toContain("Données de la stack incorrectes");
    expect(html).toContain('value="duplicate"');
    expect(html).toContain("Stack ou publication en doublon");
    expect(html).not.toContain("Composant en doublon");
    expect(html).toContain('value="discontinued"');
    expect(html).toContain("Produit ou référence abandonné");
    expect(html).toContain('value="test-data"');
    expect(html).toContain("Donnée de test ou de démonstration");
    expect(html).toContain('value="other"');
    expect(html).toContain("Autre raison interne");
  });

  it("associates labels with the required reason and optional note", () => {
    const html = render();

    expect(html).toContain('for="fc-esc-stack-withdrawal-reason"');
    expect(html).toContain('id="fc-esc-stack-withdrawal-reason"');
    expect(html).toContain('for="fc-esc-stack-withdrawal-note"');
    expect(html).toContain('id="fc-esc-stack-withdrawal-note"');
    expect(html).toContain('name="reasonCode" required');
    expect(html).toContain('name="note"');
  });
});
