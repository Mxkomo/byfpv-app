import { normalizeCompatibilityString } from "./normalize-compatibility-string";

const MOUNT_PATTERN_DIMENSIONS_PATTERN = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)/;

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
