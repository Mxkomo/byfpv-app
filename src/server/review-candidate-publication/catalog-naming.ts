// Finishing of a published name (brand + model), decided 2026-10-08 after the
// first lot: shop titles leave casing and spellings that differ between
// siblings ("TrueRC Core …" next to "TrueRC CORE …", "Flyfish" for Flyfish
// RC, "90 Degree" next to "90°"). Pure; the caller passes the catalog names
// of the same brand (and the ones planned earlier in the lot).
//
// Rules, nothing else is changed:
//   1. brand: the brand's own name when the shop sells it under a short form;
//   2. a word written with another casing by the brand's other names takes
//      the most frequent casing among them (ties: the existing catalog's
//      first); a word made of a family word plus a digit follows that word
//      ("CHERRY2" next to "Cherry" → "Cherry2");
//   3. units: "5.8Ghz" → "5.8GHz", "90 Degree" / "90 Deg" / "90deg" → "90°".

const BRAND_NAMES: Record<string, string> = {
  flyfish: "Flyfish RC",
};

export function finishBrand(brand: string) {
  return BRAND_NAMES[brand.trim().toLowerCase()] ?? brand.trim();
}

function finishUnits(model: string) {
  return model
    .replace(/(\d)\s*ghz\b/gi, "$1GHz")
    .replace(/\b(\d{2,3})\s*(?:degrees?|deg)\b\.?/gi, "$1°");
}

export function finishModel(model: string, siblingModels: readonly string[]) {
  const counts = new Map<string, Map<string, number>>();
  for (const sibling of siblingModels) {
    for (const word of finishUnits(sibling).split(/\s+/)) {
      if (!/[a-z]/i.test(word)) continue;
      const key = word.toLowerCase();
      const forms = counts.get(key) ?? new Map<string, number>();
      forms.set(word, (forms.get(word) ?? 0) + 1);
      counts.set(key, forms);
    }
  }
  const preferred = (key: string) => {
    const forms = counts.get(key);
    if (!forms) return null;
    return [...forms.entries()].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
  };
  return finishUnits(model)
    .split(/\s+/)
    .map((word) => {
      // The family word decides first: "CHERRY2" follows "Cherry" even when
      // all the CHERRY2 variants are written in capitals.
      const stem = /^([a-z]+)(\d+)$/i.exec(word);
      const stemForm = stem ? preferred(stem[1]!.toLowerCase()) : null;
      if (stemForm) return `${stemForm}${stem![2]}`;
      return preferred(word.toLowerCase()) ?? word;
    })
    .join(" ");
}
