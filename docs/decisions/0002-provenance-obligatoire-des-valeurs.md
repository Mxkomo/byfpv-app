# 0002 — Chaque valeur publiée a une provenance

- Date : 2026-10-07 (migration `20261007130000_add_component_specification_provenance.sql`)
- Code : `src/server/review-candidates/review-candidate-provenance.ts`,
  `src/server/spec-quote-verification/`

## Contexte

Les caractéristiques d'un composant (KV d'un moteur, polarisation d'une
antenne, montage d'une carte) viennent de pages fabricants ou d'annonces
marchandes. Ces sources se trompent, se contredisent ou se taisent. Un audit
du 2026-10-04 (`docs/catalog-source-discrepancies-audit-2026-10-04.md`) a
trouvé des fiches publiées en désaccord avec leur propre source.

Pour passer de ~200 à ~1 000 fiches, on envisage de faire extraire les
valeurs par un modèle de langage (`docs/component-scale-pipeline-design.md`).
Un modèle peut produire une valeur vraisemblable que la page ne contient pas.

## Décision

1. **Le modèle ne fournit jamais une valeur, seulement un candidat avec une
   citation.** Un vérificateur déterministe retrouve la citation dans le
   texte téléchargé, puis recalcule la valeur à partir de cette seule
   citation, avec les mêmes parseurs que le reste du code. Si l'une des deux
   étapes échoue, la valeur devient `null`. Des garde-fous d'attribution
   complètent la vérification : bonne section de la page, bonne variante,
   pas de conflit entre deux citations.
2. **Une personne relit avant toute publication** (`/review`, outil interne
   qui ne tourne que sur une base locale).
3. **Chaque valeur publiée garde sa provenance**, dans la colonne
   `components.specification_provenance` :

   | Provenance | Sens | Usage par le moteur de compatibilité |
   |---|---|---|
   | `proved` | Valeur prouvée par une citation que le parseur relit, puis validée. | Utilisée. |
   | `confirmed` | Valeur confirmée par la personne qui relit, d'après la source (citation non relisible ou variantes structurées). | Utilisée. |
   | `erratum` | Erreur de saisie documentée d'une marque, corrigée avec une source qui donne la bonne valeur. | Utilisée, affichée avec sa preuve. |
   | `unsourced` | Valeur saisie sans source, avec une justification. | **Traitée comme manquante**. Affichée comme non vérifiée. |

   Un champ absent de la colonne est prouvé ou confirmé. Une valeur qu'aucune
   source ne donne reste `null`.

## Alternatives écartées

- **Faire confiance au modèle au-delà d'un seuil de confiance.** Un score de
  confiance ne dit pas si la page contient la valeur. Sur le jeu de test, le
  modèle seul a le meilleur rappel (98–99 %), mais rien ne garantit que
  chaque valeur figure dans la page.
- **Garder seulement la meilleure valeur, sans trace.** Impossible ensuite
  de distinguer une valeur prouvée d'une valeur devinée, ou de rejouer un
  audit.
- **Remplir avec des valeurs typiques de la catégorie** pour passer la
  validation des schémas. C'est explicitement interdit. La validation est
  assouplie à la place (voir [0001](0001-verdicts-du-moteur-de-compatibilite.md)).

## Conséquences

- Mesuré sur 100 composants (`docs/densification-extraction-eval-100-2026-10-04.md`),
  avec le vérificateur et ses garde-fous :
  - précision de 99,4 % et 98,8 % sur deux passages du jeu tenu à l'écart ;
  - rappel de 77 % ;
  - 1 puis 2 valeurs fausses acceptées sur 208, dont la citation parlait
    d'un autre objet de la page.

  La publication automatique reste donc désactivée.
- Le catalogue a moins de valeurs, mais aucune n'est inventée. Les trous
  remontent dans le Builder comme des `missing-data`, pas comme des verdicts.
- Corriger une valeur suppose de citer une source. Les fiches bloquées faute
  de source sont documentées (`docs/*-import-blocked-missing-specs.md`, `docs/*-unconfirmed-specs.md`).
