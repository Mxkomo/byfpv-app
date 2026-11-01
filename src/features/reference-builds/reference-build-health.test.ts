import { describe, expect, it } from "vitest";
import { testFrenchCompatTranslator } from "../compatibility/test-compat-translator";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "../builder/builder-public-market-offer";
import {
  battery,
  buzzer,
  catalogs,
  esc,
  flightController,
  fpvCamera,
  frame,
  gpsModule,
  motor,
  propeller,
  radioReceiver,
  videoAntenna,
  videoTransmitter,
} from "../builder/builder-result-test-fixtures";
import { evaluateReferenceBuild } from "./reference-build-health";
import type { ReferenceBuild } from "./reference-builds";

const now = new Date("2026-10-26T12:00:00.000Z");
const fresh = "2026-10-25T05:00:00.000Z";

const build: ReferenceBuild = {
  id: "test-build",
  slugs: { fr: "build-test", en: "test-build" },
  components: {
    frameId: frame.slug,
    propellerId: propeller.slug,
    motorId: motor.slug,
    batteryId: battery.slug,
    escId: esc.slug,
    flightControllerId: flightController.slug,
    radioReceiverId: radioReceiver.slug,
    videoTransmitterId: videoTransmitter.slug,
    fpvCameraId: fpvCamera.slug,
    videoAntennaId: videoAntenna.slug,
    gpsModuleId: gpsModule.slug,
    buzzerId: buzzer.slug,
  },
  optionalCategories: ["gps-module"],
  titlePriceCeilingCents: 50_000,
  reviewedAt: "2026-10-26",
};

const parts = [
  { item: frame, units: 1 },
  { item: propeller, units: 4 },
  { item: motor, units: 4 },
  { item: battery, units: 1 },
  { item: esc, units: 1 },
  { item: flightController, units: 1 },
  { item: radioReceiver, units: 1 },
  { item: videoTransmitter, units: 1 },
  { item: fpvCamera, units: 1 },
  { item: videoAntenna, units: 1 },
  { item: gpsModule, units: 1 },
  { item: buzzer, units: 1 },
];

function offerFor(
  item: { id: string },
  units: number,
  overrides: Partial<BuilderPublicMarketOffer> = {},
): BuilderPublicMarketOffer {
  return {
    id: `offer-${item.id}`,
    targetType: "component",
    targetId: item.id,
    scope: "listing",
    provider: "aliexpress",
    market: "FR",
    currency: "EUR",
    priceCents: 1_000,
    originalPriceCents: null,
    shippingPriceCents: null,
    totalPriceCents: null,
    sellerName: null,
    availability: "unknown",
    affiliateUrlAvailable: true,
    isActive: true,
    updatedAt: fresh,
    observedAt: fresh,
    requiredUnitCount: units,
    // Propellers: one lot of 4; motors: sold one by one.
    packUnitCount: units > 1 ? (item.id === propeller.id ? 4 : 1) : null,
    ...overrides,
  };
}

function offersWith(overrides: Record<string, Partial<BuilderPublicMarketOffer> | null> = {}) {
  return Object.fromEntries(
    parts.flatMap(({ item, units }) => {
      const override = overrides[item.id];
      if (override === null) return [];
      return [
        [
          createBuilderPublicMarketOfferTargetKey("component", item.id),
          offerFor(item, units, override),
        ],
      ];
    }),
  );
}

function evaluate(marketOffers = offersWith(), referenceBuild = build, catalog = catalogs) {
  return evaluateReferenceBuild({
    build: referenceBuild,
    catalogs: catalog,
    marketOffers,
    now,
    t: testFrenchCompatTranslator,
  });
}

describe("evaluateReferenceBuild", () => {
  it("sain : tout résolu, strictement compatible, offres fraîches avec lien — total hors options", () => {
    const evaluation = evaluate();

    expect(evaluation.status).toBe("healthy");
    expect(evaluation.compatibleCheckCount).toBe(evaluation.checkCount);
    expect(evaluation.lines.every((entry) => entry.state === "ok")).toBe(true);
    // 9 single parts at 10 € + propellers (one lot, 10 €) + motors (4 × 10 €);
    // the GPS is optional: shown, never totalled.
    expect(evaluation.totalCents).toBe(9 * 1_000 + 1_000 + 4_000);
    expect(evaluation.lines.find((entry) => entry.line.slug === "gps-module")?.optional).toBe(true);
    expect(evaluation.titlePriceCeilingCents).toBe(50_000);
    expect(evaluation.lines.every((entry) => entry.offerPath?.startsWith("/out/offer/"))).toBe(true);
  });

  it("pas de prix dans le titre quand le total dépasse le plafond", () => {
    expect(evaluate(offersWith(), { ...build, titlePriceCeilingCents: 5_000 }).titlePriceCeilingCents).toBeNull();
    expect(evaluate(offersWith(), { ...build, titlePriceCeilingCents: null }).titlePriceCeilingCents).toBeNull();
  });

  it("prix partiel : une offre disparue — pas de lien, pas de total, sous-total n/m", () => {
    const evaluation = evaluate(offersWith({ [battery.id]: null }));

    expect(evaluation.status).toBe("partial-price");
    expect(evaluation.totalCents).toBeNull();
    expect(evaluation.titlePriceCeilingCents).toBeNull();
    const batteryLine = evaluation.lines.find((entry) => entry.line.slug === "battery");
    expect(batteryLine).toMatchObject({ state: "no-offer", offerPath: null });
    expect(evaluation.partialSubtotal).toEqual({
      cents: 13_000,
      pricedCount: 10,
      requiredCount: 11,
    });
  });

  it("prix partiel : un prix relevé il y a plus de 7 jours n'est plus présenté comme actuel, ni lié", () => {
    const evaluation = evaluate(
      offersWith({ [frame.id]: { observedAt: "2026-10-18T00:00:00.000Z" } }),
    );
    expect(evaluation.status).toBe("partial-price");
    expect(evaluation.lines.find((entry) => entry.line.slug === "frame")).toMatchObject({
      state: "stale",
      offerPath: null,
    });
  });

  it("prix partiel : une offre en rupture n'est jamais retenue", () => {
    const evaluation = evaluate(offersWith({ [motor.id]: { availability: "out-of-stock" } }));
    expect(evaluation.status).toBe("partial-price");
    expect(evaluation.lines.find((entry) => entry.line.slug === "motor")?.state).toBe("no-offer");
  });

  it("prix partiel : un lot d'hélices au contenu inconnu", () => {
    const evaluation = evaluate(offersWith({ [propeller.id]: { packUnitCount: null } }));
    expect(evaluation.status).toBe("partial-price");
    expect(evaluation.lines.find((entry) => entry.line.slug === "propeller")?.state).toBe(
      "unverified-pack",
    );
  });

  it("prix partiel : une offre sans lien marchand", () => {
    const evaluation = evaluate(offersWith({ [buzzer.id]: { affiliateUrlAvailable: false } }));
    expect(evaluation.status).toBe("partial-price");
    expect(evaluation.lines.find((entry) => entry.line.slug === "buzzer")).toMatchObject({
      state: "no-link",
      offerPath: null,
    });
  });

  it("une option sans offre ne dégrade pas le build", () => {
    expect(evaluate(offersWith({ [gpsModule.id]: null })).status).toBe("healthy");
  });

  it("en révision : un composant retiré du catalogue", () => {
    const evaluation = evaluate(offersWith(), build, { ...catalogs, buzzers: [] });
    expect(evaluation.status).toBe("under-review");
    expect(evaluation.missingComponents).toEqual(["buzzerId"]);
    expect(evaluation.totalCents).toBeNull();
  });

  it("en révision : un check qui n'est plus strictement compatible", () => {
    const smallFrame = {
      ...frame,
      specifications: { ...frame.specifications, max_prop_size_inches: 4 },
    };
    const evaluation = evaluate(offersWith(), build, { ...catalogs, frames: [smallFrame] });
    expect(evaluation.status).toBe("under-review");
    expect(evaluation.compatibleCheckCount).toBeLessThan(evaluation.checkCount);
  });

  it("en révision : une antenne qui ne passe que par un adaptateur", () => {
    // The fixture VTX is U.FL: U.FL → SMA needs an adapter.
    const adapterAntenna = {
      ...videoAntenna,
      specifications: { ...videoAntenna.specifications, connector_type: "SMA" },
    };
    const evaluation = evaluate(offersWith(), build, {
      ...catalogs,
      videoAntennas: [adapterAntenna],
    });
    const antennaCheck = evaluation.result.compatibilityChecks.find(
      (check) => check.id === "video-transmitter-video-antenna",
    );

    expect(antennaCheck?.compatibilityStatus).toBe("warning");
    expect(evaluation.status).toBe("under-review");
    expect(evaluation.totalCents).toBeNull();
  });

  it("en révision : une batterie dont la prise est à remplacer sur le pigtail de l'ESC", () => {
    const xt30Battery = {
      ...battery,
      specifications: { ...battery.specifications, connector_type: "XT30" },
    };
    const pigtailEsc = {
      ...esc,
      specifications: { ...esc.specifications, power_connector_mounting: "pigtail" as const },
    };
    const evaluation = evaluate(offersWith(), build, {
      ...catalogs,
      batteries: [xt30Battery],
      escs: [pigtailEsc],
    });
    const connectorCheck = evaluation.result.compatibilityChecks.find(
      (check) => check.id === "battery-connector",
    );

    expect(connectorCheck?.compatibilityStatus).toBe("warning");
    expect(evaluation.status).toBe("under-review");
    expect(evaluation.totalCents).toBeNull();
  });
});
