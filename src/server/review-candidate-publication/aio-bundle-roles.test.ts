import { describe, expect, it } from "vitest";
import type { ReviewFieldDecision } from "../review-candidates/review-candidate-types";
import { planAioBundleRoles } from "./aio-bundle-roles";

const fields = (decisions: Record<string, ReviewFieldDecision | null>) =>
  Object.entries(decisions).map(([field, decision]) => ({ field, decision }));

const receiverKept = { receiverProtocol: "accepted", receiverFrequencyMhz: "accepted" } as const;
const vtxAbsent = { vtxFrequencyMhz: "not-applicable", vtxOutputPowerMw: "not-applicable", vtxAntenna: "not-applicable" } as const;

describe("rôles du bundle publié depuis une fiche AIO", () => {
  it("3in1 sans VTX déclaré : FC + ESC + récepteur, pas de VTX", () => {
    expect(planAioBundleRoles(fields({ mcu: "accepted", ...receiverKept, ...vtxAbsent }))).toEqual({
      ok: true,
      roles: ["flight-controller", "esc", "radio-receiver"],
    });
  });

  it("5in1 : FC + ESC + récepteur + VTX, même avec une puissance inconnue", () => {
    expect(
      planAioBundleRoles(fields({ ...receiverKept, vtxFrequencyMhz: "accepted", vtxOutputPowerMw: "unknown", vtxAntenna: "corrected" })),
    ).toEqual({ ok: true, roles: ["flight-controller", "esc", "radio-receiver", "video-transmitter"] });
  });

  it("carte FC + ESC seule : ni récepteur ni VTX", () => {
    expect(
      planAioBundleRoles(fields({ receiverProtocol: "not-applicable", receiverFrequencyMhz: "not-applicable", ...vtxAbsent })),
    ).toEqual({ ok: true, roles: ["flight-controller", "esc"] });
  });

  it("bloque un VTX dont la revue ne dit pas s'il existe", () => {
    const plan = planAioBundleRoles(fields({ ...receiverKept, vtxFrequencyMhz: "unknown", vtxOutputPowerMw: "unknown", vtxAntenna: null }));
    expect(plan.ok).toBe(false);
    expect(!plan.ok && plan.reasons).toEqual(["VTX intégré : présence non déterminée (aucune valeur retenue, ni « Pas de VTX intégré »)"]);
  });

  it("bloque un VTX « Non applicable » sur une partie des champs", () => {
    const plan = planAioBundleRoles(fields({ ...receiverKept, vtxFrequencyMhz: "not-applicable", vtxOutputPowerMw: "accepted", vtxAntenna: "unknown" }));
    expect(!plan.ok && plan.reasons).toEqual(["VTX intégré : « Non applicable » sur une partie des champs seulement"]);
  });
});
