/**
 * Normalise une valeur texte libre du catalogue (fréquence, connecteur,
 * motif de montage, protocole...) avant une comparaison d'égalité entre
 * deux composants. Ces champs sont sourcés indépendamment par produit
 * (fiches AliExpress hétérogènes) : la même valeur y apparaît avec une
 * casse différente ("u.FL" / "U.FL") ou un espacement différent
 * ("5.8GHz" / "5.8 GHz"), sans que cela représente une vraie différence
 * technique. Une égalité stricte (`===`) sur la valeur brute traite ces
 * variantes comme incompatibles à tort — voir l'audit pré-promotion du
 * 2026-09-01 (bugs `frequency_band`/`antenna_connector`).
 *
 * Supprime tous les espaces (pas seulement les espaces superflus en début/
 * fin) car la variation observée est aussi bien "espace en trop entre deux
 * mots" ("5.8 GHz") que "absence totale d'espace" ("5.8GHz") pour désigner
 * la même valeur.
 */
export function normalizeCompatibilityString(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "");
}
