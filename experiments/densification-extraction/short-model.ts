// The model of a fiche describes the PRODUCT (brand family + distinctive
// traits: generation, length, angle, feed), not the shop title: connector and
// polarization are the variant key (identity.variant), and shop words (pack
// counts, colours, "Antenna", "Choose Polarization") are not identity.
//   "Core 5.8GHz 85mm MMCX 90° Antenna - Grey - RHCP" → "Core 5.8GHz 85mm 90°"
// Connector writings that carry an angle ("MMCX-J" straight / "MMCX-JW"
// angled) are kept: they tell two products apart.

const SHOP_PHRASES = [
  /\bchoose (?:your )?(?:polari[sz]ation|colou?r|length)\b/gi,
  /\(?\bset of \d+\)?/gi,
  /\(?\b\d+\s*(?:pcs?\.?|pieces?|pack)\b\.?\)?/gi,
  /\b\d+\s*x\b/gi,
  /\bfor (?:rc )?(?:fpv )?drones?\b/gi,
  /\bextended wire\b/gi,
];
const SHOP_WORDS = new Set([
  "antenna", "antennas", "antenne", "antennes", "fpv", "omnidirectional", "omni", "connector", "pc",
  "grey", "gray", "black", "red", "blue", "white", "green", "teal", "yellow", "orange", "purple", "pink", "clear", "bla",
]);
const VARIANT_WORDS = /^(?:sma|rp-?sma|mmcx|u\.?fl|ipex(?:-?1)?|ipx|rhcp|lhcp)$/i;

export function shortModel(title: string, brand: string) {
  let text = title.replace(/[​-‏⁠﻿]/g, "");
  text = text.replace(new RegExp(`\\b${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), " ");
  // The rest of a two-word brand ("Flyfish RC Osprey" sold by vendor "Flyfish"),
  // or the brand glued to it ("FlyFishRC Osprey").
  text = text.replace(/^\s*rc\b/i, " ");
  const brandKey = brand.toLowerCase().replace(/[^a-z0-9]/g, "");
  text = text.replace(/^\s*(\S+)/, (word) => (brandKey && word.trim().toLowerCase().replace(/[^a-z0-9]/g, "").startsWith(brandKey) ? " " : word));
  for (const phrase of SHOP_PHRASES) text = text.replace(phrase, " ");
  // "(LHCP/RHCP PC)", "LHCP(PC)": polarization lists in brackets.
  text = text.replace(/\((?:[^()]*\b(?:rhcp|lhcp)\b[^()]*)\)/gi, " ");
  const kept: string[] = [];
  for (const raw of text.split(/[\s,|]+|\s[-–]\s/)) {
    // "D-POLE-MMCX" → "D-POLE"; "90°-MMCX" → "90°"; keep "MMCX-J", "MMCX-JW".
    const word = raw
      .replace(/^[-–(]+|[-–),.:]+$/g, "")
      .replace(/-(?:rp-?sma|sma|mmcx|u\.?fl|ipex)$/i, "")
      .replace(/^(?:rp-?sma|sma|mmcx|u\.?fl|ipex)-(?!jw?\b)/i, "");
    if (!word || VARIANT_WORDS.test(word) || SHOP_WORDS.has(word.toLowerCase())) continue;
    if (!kept.some((known) => known.toLowerCase() === word.toLowerCase())) kept.push(word);
  }
  return kept.join(" ").trim();
}
