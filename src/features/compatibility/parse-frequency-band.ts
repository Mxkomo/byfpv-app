/**
 * Plage de fréquence normalisée en GHz. Une valeur ponctuelle ("5.8GHz")
 * devient une plage réduite à un point (minGhz === maxGhz).
 */
export type FrequencyBandRangeGhz = Readonly<{
  minGhz: number;
  maxGhz: number;
}>;

const NUMBER_WITH_UNIT_PATTERN = /^(\d+(?:\.\d+)?)(ghz|g|mhz)?$/;

type ParsedEndpoint = { value: number; unit: "ghz" | "mhz" | null };

function parseEndpoint(raw: string): ParsedEndpoint | null {
  const match = NUMBER_WITH_UNIT_PATTERN.exec(raw);

  if (!match) {
    return null;
  }

  const unit = match[2] === undefined ? null : match[2] === "mhz" ? "mhz" : "ghz";

  return { value: Number(match[1]), unit };
}

function toGhz(value: number, unit: "ghz" | "mhz") {
  return unit === "mhz" ? value / 1000 : value;
}

/**
 * Convertit un `frequency_band` texte libre du catalogue en plage numérique.
 * Formats réels observés en base (2026-09-23) : "5.8GHz", "5.8 GHz",
 * "5.8G", "5.75 GHz", "5.5-6.0 GHz", "5.5–6.0 GHz", "5.3–6.2 GHz" (tiret
 * ASCII ou demi-cadratin, unité portée seulement par la borne haute).
 *
 * Retourne `null` pour toute valeur non reconnue (unité absente, plusieurs
 * bandes "2.4 GHz / 915 MHz", borne min > max…) : l'appelant doit alors
 * traiter la donnée comme inexploitable (missing-data), jamais deviner.
 */
export function parseFrequencyBandGhz(value: string): FrequencyBandRangeGhz | null {
  const normalized = value
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/,/g, ".")
    .replace(/[–—−~]/g, "-");

  const parts = normalized.split("-");

  if (parts.length === 1) {
    const endpoint = parseEndpoint(parts[0]);

    if (!endpoint || endpoint.unit === null || endpoint.value <= 0) {
      return null;
    }

    const ghz = toGhz(endpoint.value, endpoint.unit);
    return { minGhz: ghz, maxGhz: ghz };
  }

  if (parts.length !== 2) {
    return null;
  }

  const low = parseEndpoint(parts[0]);
  const high = parseEndpoint(parts[1]);

  if (!low || !high || high.unit === null) {
    return null;
  }

  // "5.5-6.0 GHz" : l'unité de la borne haute s'applique aux deux bornes.
  const minGhz = toGhz(low.value, low.unit ?? high.unit);
  const maxGhz = toGhz(high.value, high.unit);

  if (minGhz <= 0 || minGhz > maxGhz) {
    return null;
  }

  return { minGhz, maxGhz };
}

export function frequencyBandRangesOverlap(
  a: FrequencyBandRangeGhz,
  b: FrequencyBandRangeGhz,
): boolean {
  return a.minGhz <= b.maxGhz && b.minGhz <= a.maxGhz;
}

/**
 * Plage en MHz (format du champ `frequencyRangeMhz` de l'extraction et de la
 * revue) → `frequency_band` du catalogue, relu à l'identique par
 * `parseFrequencyBandGhz` : "5.8 GHz" pour une valeur seule, "4.9-5.3 GHz"
 * pour une plage.
 */
export function formatFrequencyBandFromMhz(range: Readonly<{ minMhz: number; maxMhz: number }>): string {
  const ghz = (mhz: number) => String(mhz / 1000);
  return range.minMhz === range.maxMhz
    ? `${ghz(range.minMhz)} GHz`
    : `${ghz(range.minMhz)}-${ghz(range.maxMhz)} GHz`;
}
