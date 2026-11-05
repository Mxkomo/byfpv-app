import { describe, expect, it } from "vitest";
import { pendingMigrations } from "./local-schema-status";

describe("schéma local des outils de revue", () => {
  const files = [
    "20260924120000_harden_user_tables.sql",
    "20260925130000_add_market_offer_missing_product_streak.sql",
    "20261105120000_add_component_offer_variant_proposals.sql",
    "README.md",
  ];

  it("liste les migrations du dépôt absentes de l'historique local, dans l'ordre", () => {
    expect(pendingMigrations({ files, applied: ["20260924120000", "20261105120000"] })).toEqual({
      ok: false,
      missing: ["20260925130000_add_market_offer_missing_product_streak.sql"],
    });
  });

  it("à jour quand chaque migration est enregistrée (une version en plus en base ne gêne pas)", () => {
    expect(pendingMigrations({ files, applied: ["20260924120000", "20260925130000", "20261105120000", "20250101000000"] })).toEqual({ ok: true, missing: [] });
  });
});
