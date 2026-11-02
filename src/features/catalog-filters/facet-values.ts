// Normalisation des valeurs de filtre (docs/filters-redesign-2026-11-02.md).
// Les specs du catalogue sont du texte libre : la même valeur s'écrit de
// plusieurs façons ("5.8GHz", "5.8 GHz", "5.5–6.0 GHz" qui couvre 5,8 GHz ;
// "ICM42688P", "ICM-42688-P"). Ces fonctions dérivent une valeur de filtre
// stable, sans jamais modifier ni compléter la donnée : une valeur non
// reconnue reste telle quelle, une valeur absente donne [] ("Non renseigné").
import { parseFrequencyBandGhz } from "../compatibility/parse-frequency-band";

/** Clé d'URL d'une valeur : minuscules, sans espaces ni accents ("Flyfish RC"
 * → "flyfish-rc", "U.FL" → "u.fl", "5.8GHz" → "5.8ghz"). Une valeur brute
 * d'un ancien lien ("MMCX") donne donc la même clé que la valeur normalisée. */
export function toFacetKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Bandes de référence, en GHz. Une plage du catalogue ("5.3–6.2 GHz")
 * compte pour chaque bande de référence qu'elle couvre. */
const REFERENCE_FREQUENCY_BANDS_GHZ = [0.868, 0.915, 1.3, 2.4, 4.9, 5.8] as const;

/** Valeur de bande ("5.8ghz", "915mhz") pour une bande de référence. */
function frequencyBandValue(ghz: number) {
  return ghz < 1 ? `${Math.round(ghz * 1000)}mhz` : `${ghz}ghz`;
}

/** Bandes de référence couvertes par un `frequency_band` du catalogue.
 * Plusieurs bandes séparées par "/" ("2.4 GHz / 915 MHz") sont lues une à
 * une ; une valeur illisible ne donne aucune bande. */
export function normalizeFrequencyBands(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const bands = new Set<string>();

  for (const part of raw.split("/")) {
    const range = parseFrequencyBandGhz(part.trim());
    if (!range) continue;

    for (const band of REFERENCE_FREQUENCY_BANDS_GHZ) {
      const tolerance = band < 1 ? 0.005 : 0.05;
      if (band >= range.minGhz - tolerance && band <= range.maxGhz + tolerance) {
        bands.add(frequencyBandValue(band));
      }
    }
  }

  return REFERENCE_FREQUENCY_BANDS_GHZ.map(frequencyBandValue).filter((band) => bands.has(band));
}

/** "5.8ghz" → { value: 5.8, unit: "GHz" } pour l'affichage localisé. */
export function parseFrequencyBandValue(value: string): { value: number; unit: "GHz" | "MHz" } | null {
  const match = /^(\d+(?:\.\d+)?)(ghz|mhz)$/.exec(value);
  if (!match) return null;
  return { value: Number(match[1]), unit: match[2] === "mhz" ? "MHz" : "GHz" };
}

/** "LHCP/RHCP" (antenne vendue dans les deux sens) compte pour LHCP et pour
 * RHCP ; "linear" s'écrit "Linear". */
export function normalizePolarizations(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return uniqueValues(
    raw
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => (/^linear$/i.test(part) ? "Linear" : part.toUpperCase())),
  );
}

/** Connecteurs RF et d'alimentation : casse unifiée ("u.FL" → "U.FL"). */
export function normalizeConnector(raw: string | null | undefined): string[] {
  const value = raw?.trim();
  return value ? [value.toUpperCase()] : [];
}

/** Entraxe "30.5x30.5mm (Φ4mm)" → "30.5x30.5". Une valeur sans motif
 * reconnaissable reste telle quelle. */
export function normalizeMountPattern(raw: string | null | undefined): string[] {
  const value = raw?.trim();
  if (!value) return [];
  const match = /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i.exec(value);
  return [match ? `${match[1]}x${match[2]}` : value];
}

/** Microcontrôleur : la famille ("STM32F405RGT6" → "F405"). */
export function normalizeMcu(raw: string | null | undefined): string[] {
  const value = raw?.trim();
  if (!value) return [];
  const match = /(?:STM32|AT32)?([FGH]\d{3})/i.exec(value);
  return [match ? match[1].toUpperCase() : value];
}

/** Gyroscopes : "ICM-42688-P", "ICM42688P" et "ICM42688" désignent la même
 * puce ; deux gyros ("ICM42688P & ICM42605") comptent pour les deux. */
export function normalizeGyros(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return uniqueValues(
    raw
      .split(/[&/,+]/)
      .map((part) => part.trim().toUpperCase().replace(/-/g, ""))
      .filter(Boolean)
      .map((part) => part.replace(/^(ICM\d{5})P$/, "$1")),
  );
}

/** Résolution caméra : "1200TVL" et "1200 TVL" sont la même valeur. */
export function normalizeVideoResolution(raw: string | null | undefined): string[] {
  const value = raw?.trim();
  if (!value) return [];
  const tvl = /^(\d+)\s*tvl$/i.exec(value);
  return [tvl ? `${tvl[1]} TVL` : value];
}

/** Systèmes vidéo : "NTSC/PAL" et "PAL/NTSC" comptent pour NTSC et PAL. */
export function normalizeVideoSystems(raw: string | null | undefined): string[] {
  const value = raw?.trim();
  if (!value) return [];
  if (!/^[a-z]+(\s*\/\s*[a-z]+)+$/i.test(value)) return [value];
  return uniqueValues(value.split("/").map((part) => part.trim().toUpperCase()));
}

/** Matière d'hélice : "polycarbonate" s'écrit "PC" comme les autres fiches. */
export function normalizePropellerMaterial(raw: string | null | undefined): string[] {
  const value = raw?.trim();
  if (!value) return [];
  return [/^polycarbonate$/i.test(value) ? "PC" : value];
}

/** Liaison au contrôleur de vol : la précision entre parenthèses est
 * retirée ("UART (TTL)" → "UART"). */
export function normalizeFcConnection(raw: string | null | undefined): string[] {
  const value = raw?.replace(/\s*\(.*\)\s*$/, "").trim();
  return value ? [value] : [];
}

/** Chaque nombre de cellules supporté par une plage min–max (une batterie
 * 6S convient si 6 est dans la plage). */
export function batteryCellsInRange(min: number | null | undefined, max: number | null | undefined): string[] {
  if (min == null || max == null || min > max) return [];
  const cells: string[] = [];
  for (let count = min; count <= max; count += 1) cells.push(String(count));
  return cells;
}

/** Tranches de longueur d'antenne. Seuils placés dans les trous de la
 * répartition réelle du catalogue (2026-11-02, local et cloud : 20–35 mm,
 * 60 mm, 77–87 mm, 123–200 mm), pour qu'aucune antenne ne soit à la limite. */
export const ANTENNA_LENGTH_BINS = [
  { value: "short", maxMm: 70 },
  { value: "medium", maxMm: 110 },
  { value: "long", maxMm: Number.POSITIVE_INFINITY },
] as const;

export function antennaLengthBin(lengthMm: number | null | undefined): string[] {
  if (lengthMm == null) return [];
  const bin = ANTENNA_LENGTH_BINS.find((candidate) => lengthMm < candidate.maxMm);
  return bin ? [bin.value] : [];
}

function uniqueValues(values: string[]) {
  return [...new Set(values)];
}
