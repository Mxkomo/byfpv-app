import { describe, expect, it } from "vitest";
import {
  aioIntegratedPartOf,
  aioIntegratedPartState,
  inconsistentAioParts,
  planAioPartAbsence,
} from "./review-candidate-integrated";
import type { ReviewFieldDecision } from "./review-candidate-types";

type Decisions = Record<string, ReviewFieldDecision | null>;
const fields = (decisions: Decisions) => Object.entries(decisions).map(([field, decision]) => ({ field, decision }));

// BETAFPV Matrix 1S 3in1 HD as reviewed on 2026-11-05: receiver kept, VTX
// fields found nowhere (the board has no VTX), other fields partly decided.
const matrix3in1: Decisions = {
  mountingPatternMm: "accepted",
  batteryConnectorMounting: "unknown",
  receiverProtocol: "accepted",
  receiverFrequencyMhz: "accepted",
  vtxFrequencyMhz: null,
  vtxOutputPowerMw: null,
  vtxAntenna: null,
  mcu: null,
};

describe("éléments intégrés d'une fiche AIO", () => {
  it("rattache chaque champ récepteur / VTX à son élément", () => {
    expect(aioIntegratedPartOf("receiverFrequencyMhz")).toBe("receiver");
    expect(aioIntegratedPartOf("vtxAntenna")).toBe("vtx");
    expect(aioIntegratedPartOf("mcu")).toBeNull();
  });

  it("lit l'état de chaque élément", () => {
    expect(aioIntegratedPartState(fields(matrix3in1), "receiver")).toBe("present");
    expect(aioIntegratedPartState(fields(matrix3in1), "vtx")).toBe("undetermined");
    const declared = { ...matrix3in1, vtxFrequencyMhz: "not-applicable", vtxOutputPowerMw: "not-applicable", vtxAntenna: "not-applicable" } as const;
    expect(aioIntegratedPartState(fields(declared), "vtx")).toBe("absent");
    expect(aioIntegratedPartState(fields({ ...matrix3in1, vtxFrequencyMhz: "not-applicable", vtxAntenna: "unknown" }), "vtx")).toBe("inconsistent");
    expect(aioIntegratedPartState(fields({ ...matrix3in1, vtxFrequencyMhz: "unknown", vtxOutputPowerMw: "unknown", vtxAntenna: "unknown" }), "vtx")).toBe(
      "undetermined",
    );
  });

  it("« Pas de VTX intégré » marque les trois champs VTX, et seulement eux", () => {
    expect(planAioPartAbsence("aio", fields(matrix3in1), "vtx")).toEqual({
      ok: true,
      fields: ["vtxFrequencyMhz", "vtxOutputPowerMw", "vtxAntenna"],
    });
    // A field already « Non applicable » is not rewritten.
    expect(planAioPartAbsence("aio", fields({ ...matrix3in1, vtxAntenna: "not-applicable" }), "vtx")).toEqual({
      ok: true,
      fields: ["vtxFrequencyMhz", "vtxOutputPowerMw"],
    });
  });

  it("n'efface jamais une valeur retenue, et reste réservée aux AIO", () => {
    expect(planAioPartAbsence("aio", fields(matrix3in1), "receiver")).toEqual({
      ok: false,
      error: "part-has-values",
      detail: "receiverProtocol, receiverFrequencyMhz",
    });
    expect(planAioPartAbsence("flight-controller", fields(matrix3in1), "vtx")).toEqual({ ok: false, error: "not-aio" });
  });

  it("refuse à la validation un élément « Non applicable » sur une partie de ses champs seulement", () => {
    expect(inconsistentAioParts("aio", fields(matrix3in1))).toEqual([]);
    expect(inconsistentAioParts("aio", fields({ ...matrix3in1, vtxFrequencyMhz: "not-applicable", vtxOutputPowerMw: "unknown", vtxAntenna: "unknown" }))).toEqual([
      "vtx",
    ]);
    expect(inconsistentAioParts("frame", fields({ vtxFrequencyMhz: "not-applicable" }))).toEqual([]);
  });
});
