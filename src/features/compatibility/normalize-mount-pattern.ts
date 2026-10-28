import { normalizeCompatibilityString } from "./normalize-compatibility-string";

// "26mm x 26mm" (BetaFPV) as well as "26x26".
const MOUNT_PATTERN_DIMENSIONS_PATTERN = /^(\d+(?:\.\d+)?)(?:mm)?[x×](\d+(?:\.\d+)?)/;

/**
 * Les fabricants FPV notent le même standard de montage avec ou sans la
 * décimale ("30x30" vs "30.5x30.5", "20x20" vs "20.5x20.5", "16x16" vs
 * "16.5x16.5") — l'espacement réel des vis est identique, seule la
 * convention d'arrondi diffère selon le fabricant ou le revendeur (voir
 * l'incident live où le stack Diatone Mamba MK4 F722 APP 55A, noté
 * "30x30", était refusé par une frame notée "30.5x30.5" pour le même
 * montage). On arrondit chaque dimension à l'entier inférieur avant de
 * comparer, pour que ces deux notations ne produisent jamais une
 * incompatibilité artificielle.
 *
 * Le texte au-delà des deux dimensions ("mm (M3)", "mm (Φ4mm)"...), parfois
 * présent sur les FC/ESC autonomes, est ignoré de la même façon : il décrit
 * une précision de vis/diamètre, jamais un montage réellement différent.
 *
 * Si la valeur ne commence pas par un motif "AxB" reconnaissable, on
 * retombe sur la normalisation générique (casse/espaces) plutôt que de
 * risquer un faux rapprochement entre deux valeurs qu'on ne sait pas
 * interpréter.
 */
export function normalizeMountPatternMm(value: string): string {
  const normalized = normalizeCompatibilityString(value);
  const match = MOUNT_PATTERN_DIMENSIONS_PATTERN.exec(normalized);

  if (!match) {
    return normalized;
  }

  const [, width, height] = match;
  return `${normalizeMountDimensionMm(Number(width))}x${normalizeMountDimensionMm(Number(height))}`;
}

/**
 * Même tolérance par arrondi inférieur que normalizeMountPatternMm
 * ci-dessus, mais pour une dimension mm isolée plutôt qu'un motif "AxB" —
 * ex. la largeur de plaque caméra FPV (camera_widths_mm), notée "19" par un
 * fabricant et "19.5" par un autre pour la même largeur physique, sans
 * motif "AxB" à analyser. Voir checkFrameFpvCameraCompatibility.
 */
export function normalizeMountDimensionMm(value: number): number {
  return Math.floor(value);
}

/**
 * Fixation moteur tinywhoop à 3 vis : « 3-M1.4-6.6mm » (BetaFPV), « 3xM1.4
 * @6.6 », « 3 x M1.4 6.6mm »… — 3 vis M1.4 sur un cercle de 6,6 mm. Forme
 * canonique : « 3xm1.4@6.6 » (minuscules, comme
 * normalizeCompatibilityString). Le motif « AxB » plus haut ne la reconnaît
 * jamais (le « x » y est suivi d'un « m »), donc les deux formats ne se
 * confondent pas.
 */
const THREE_SCREW_MOUNT_PATTERN =
  /^3[-x×]?m(\d+(?:\.\d+)?)[-@x×]?(\d+(?:\.\d+)?)(?:mm)?$/;

export function normalizeThreeScrewMountPattern(value: string): string | null {
  const match = THREE_SCREW_MOUNT_PATTERN.exec(normalizeCompatibilityString(value));
  if (!match) return null;
  const [, screw, circle] = match;
  return `3xm${Number(screw)}@${Number(circle)}`;
}

/**
 * Motifs différents à l'écriture mais identiques en pratique, après
 * normalizeMountPatternMm. Le motif des cartes AIO de whoop est noté
 * 25,5×25,5 par les frames (BetaFPV Air65 : « 25.5×25.5mm ») et 26×26 par
 * les cartes (BetaFPV Matrix 1S : « 26mm x 26mm ») — l'arrondi inférieur
 * donne 25x25 contre 26x26.
 */
const MOUNT_PATTERN_EQUIVALENCE_GROUPS: readonly (readonly string[])[] = [
  ["25x25", "26x26"],
];

function canonicalMountPattern(value: string) {
  const threeScrew = normalizeThreeScrewMountPattern(value);
  if (threeScrew) return threeScrew;
  const normalized = normalizeMountPatternMm(value);
  return (
    MOUNT_PATTERN_EQUIVALENCE_GROUPS.find((group) => group.includes(normalized))?.[0] ??
    normalized
  );
}

/** Deux motifs de montage désignent-ils la même fixation ? Arrondi
 * inférieur (normalizeMountPatternMm), format 3 vis canonique, et groupes
 * d'équivalence ci-dessus. */
export function areMountPatternsEquivalent(left: string, right: string): boolean {
  return canonicalMountPattern(left) === canonicalMountPattern(right);
}
