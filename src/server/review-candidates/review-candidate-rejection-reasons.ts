// Why the pipeline (or the same guards on a reviewer's quote) rejected a
// value, in plain words.
const REJECTION_REASONS: Record<string, string> = {
  "quote-not-found": "citation introuvable dans la page",
  "quote-missing": "pas de citation",
  "recompute-failed": "le parseur ne relit pas la citation",
  "recompute-mismatch": "la citation se relit avec une autre valeur",
  "quote-ambiguous": "la citation énonce plusieurs valeurs",
  "out-of-bounds": "valeur hors bornes",
  "variant-unresolved": "variante non résolue",
  "variant-mismatch": "la valeur ne correspond pas à la variante cible",
  "variant-axis-ambiguous": "la page mentionne plusieurs valeurs pour cet axe de variante",
  "page-invalid": "page invalide (vide, login, ne nomme pas la cible)",
  "contradicts-target": "contredit la clé de variante de la cible",
  "other-version": "la citation porte sur une autre version",
  "other-product-section": "la citation est dans la section d’un autre produit",
  "parallel-section": "la citation est dans une section parallèle (autre configuration)",
  "page-conflict": "la page donne une autre valeur ailleurs",
  "other-object": "la citation parle d’un autre objet de la page",
};

export function rejectionReasonLabel(reason: string | null) {
  return reason ? (REJECTION_REASONS[reason] ?? reason) : null;
}
