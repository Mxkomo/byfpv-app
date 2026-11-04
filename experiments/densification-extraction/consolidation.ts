// Per-component consolidation of verified values across sources (design
// report §3.4), for the fields the compatibility engine depends on.
//
//   proved-manufacturer  ≥1 accepted value from the brand's official domain,
//                        no contradicting accepted value
//   proved-2-sources     ≥2 concordant accepted values from 2 INDEPENDENT
//                        sources, no contradiction
//   proved-1             a single accepted value from a retailer
//   conflict             ≥2 accepted values that differ
//   missing              no accepted value
//
// Independence: two sources on different domains whose quoted lines are
// identical count as ONE source — retailers copy the manufacturer's sheet,
// and two copies prove the transcription, not the fact (and they repeat its
// mistakes, like the "Nano Kit V3 … 500mw" sentence).
//
// Two publication policies are measured:
//   "manufacturer-or-2"  publish a field if proved-manufacturer or
//                        proved-2-sources (design report);
//   "two-sources"        publish a field only if proved-2-sources.

import { normalizeQuote } from "../../src/server/spec-quote-parsing/spec-quote-parsers";
import { sameValue, type EvalCategory } from "../../src/server/spec-quote-verification/fields";

// Fields used by the compatibility rules (design report §2.2), restricted to
// the fields this prototype extracts.
export const COMPATIBILITY_FIELDS: Record<EvalCategory, string[]> = {
  "video-antenna": ["frequencyRangeMhz", "connector"],
  "video-transmitter": ["videoSystem", "frequencyMhz", "connector"],
  // stackMountPatternsMm: read by the frame ↔ FC/stack/AIO mount rule
  // (2026-10-28); ductDiameterMm by the duct ↔ propeller rule.
  frame: ["supportedPropSizeIn", "motorMountPatternsMm", "cameraWidthsMm", "stackMountPatternsMm", "ductDiameterMm"],
  motor: ["motorMountPatternMm", "shaftDiameterMm"],
  "flight-controller": ["mountingPatternMm", "inputCellMin", "inputCellMax"],
  esc: ["inputCellMin", "inputCellMax"],
  aio: ["mountingPatternMm", "inputCellMin", "inputCellMax", "batteryConnector", "receiverProtocol", "vtxFrequencyMhz", "vtxAntenna"],
};

// Official domains per brand (lower-case brand → hosts).
const MANUFACTURER_DOMAINS: Record<string, string[]> = {
  hglrc: ["www.hglrc.com"],
  rushfpv: ["rushfpv.net"],
  holybro: ["holybro.com", "docs.holybro.com"],
  diatone: ["www.diatone.us"],
  betafpv: ["betafpv.com"],
  walksnail: ["www.caddxfpv.com"],
  caddxfpv: ["www.caddxfpv.com"],
  tbs: ["www.team-blacksheep.com"],
  iflight: ["shop.iflight.com"],
  axisflying: ["www.axisflying.com"],
  geprc: ["geprc.com"],
  matek: ["www.mateksys.com"],
  hdzero: ["docs.hd-zero.com", "hdzero.us", "www.hd-zero.com"],
  lumenier: ["www.lumenier.com"],
  foxeer: ["www.foxeer.com"],
  speedybee: ["www.speedybee.com"],
  emax: ["emaxmodel.com"],
  "t-motor": ["store.tmotor.com"],
  happymodel: ["www.happymodel.cn"],
  newbeedrone: ["newbeedrone.com"],
  rcinpower: ["rcinpower.com"],
  hqprop: ["www.hqprop.com"],
  runcam: ["www.runcam.com"],
  tattu: ["www.genstattu.com"],
};

export type FieldStatus = "proved-manufacturer" | "proved-2-sources" | "proved-1" | "conflict" | "missing";

export type SourceValue = {
  sourceId: string;
  url: string;
  brand: string;
  value: unknown;
  quoteLine: string | null;
};

export function isManufacturerSource(brand: string, url: string) {
  return (MANUFACTURER_DOMAINS[brand.toLowerCase()] ?? []).includes(new URL(url).host);
}

export function consolidateField(values: SourceValue[]): { status: FieldStatus; value: unknown } {
  const accepted = values.filter((entry) => entry.value !== null && entry.value !== undefined);
  if (accepted.length === 0) return { status: "missing", value: null };

  const first = accepted[0]!.value;
  if (accepted.some((entry) => !sameValue(entry.value, first))) return { status: "conflict", value: null };

  if (accepted.some((entry) => isManufacturerSource(entry.brand, entry.url))) {
    return { status: "proved-manufacturer", value: first };
  }

  // Independent sources: distinct domains, and distinct quoted lines.
  const independent: SourceValue[] = [];
  for (const entry of accepted) {
    const host = new URL(entry.url).host;
    const line = entry.quoteLine ? normalizeQuote(entry.quoteLine) : null;
    const duplicate = independent.some(
      (kept) => new URL(kept.url).host === host || (line !== null && kept.quoteLine !== null && normalizeQuote(kept.quoteLine) === line),
    );
    if (!duplicate) independent.push(entry);
  }

  return { status: independent.length >= 2 ? "proved-2-sources" : "proved-1", value: first };
}

export function publishable(status: FieldStatus, policy: "manufacturer-or-2" | "two-sources") {
  return policy === "two-sources"
    ? status === "proved-2-sources"
    : status === "proved-manufacturer" || status === "proved-2-sources";
}
