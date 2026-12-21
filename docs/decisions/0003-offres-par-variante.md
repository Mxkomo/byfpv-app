# 0003 — Des offres par variante plutôt que par annonce

- Date : 2026-11-05 (migration `20261105120000_add_component_offer_variant_proposals.sql`)
- Code : `src/server/offer-matching/variant-axes.ts`,
  `src/server/market-offer-refresh/variant-offer-refresh.ts`,
  `src/features/builder/builder-public-market-offer.ts`,
  `scripts/refresh-market-offers.ts`

## Contexte

Une annonce AliExpress vend souvent plusieurs variantes : connecteurs,
longueurs, KV, lots de 1 ou 4, accessoire seul. Les offres étaient attachées
à l'annonce entière. Leur prix venait de `productdetail.get`, qui renvoie le
prix de la variante **la moins chère**.

Le 2026-11-05, une antenne Cherry II s'affichait à 7,29 €. C'était le prix
des patins antidérapants vendus dans la même annonce, alors que les antennes
coûtent plus de 20 €. L'audit qui a suivi a relu les 321 offres visibles avec
l'API SKU d'AliExpress. Résultat : **40 offres affichaient le prix d'autre
chose que la fiche**, par exemple :

- un accessoire ;
- le contrôleur de vol seul au lieu de la stack ;
- un moteur d'un autre KV.

## Décision

- Une offre a une portée (`offer_scope`) :
  - `variant` : elle est attachée à **une** variante (`sku_id`) et prend son
    prix dans cette variante seulement ;
  - `listing` : elle reste au niveau de l'annonce, quand aucune variante ne
    peut être identifiée comme la fiche.
- Une variante **est** la fiche si deux conditions sont remplies. Aucun axe
  lu dans ses propriétés ne contredit la fiche : connecteur, polarisation,
  longueur, KV, stator, capacité, cellules, prise, taille de lot. Et elle
  n'est ni un accessoire, ni une autre pièce. Ces règles sont testées sur de
  vrais libellés.
- Dans le Builder, une offre de variante passe avant une offre d'annonce. Le
  prix d'une offre d'annonce s'affiche « À partir de (prix de l'annonce) »,
  avec une mention indiquant que la variante peut coûter plus.
- Le rafraîchissement quotidien relit chaque offre de variante avec un appel
  SKU par annonce. Une annonce qui ne vend qu'une seule variante, et que les
  règles reconnaissent comme la fiche, passe au niveau de la variante.
- Une offre de variante proposée (une autre variante de l'annonce, ou une
  annonce de remplacement) n'est créée qu'après validation humaine dans
  `/review/offers`, puis exportée au cloud par un script SQL relu. Seule
  exception : la conversion automatique, décrite au point précédent, d'une
  offre déjà validée dont l'annonce ne vend qu'une variante reconnue.

## Alternatives écartées

- **Garder le prix de l'annonce en le présentant comme indicatif.** Le
  comparateur classerait quand même les builds sur un prix faux.
- **Retenir le prix maximal de l'annonce.** Faux dans l'autre sens : un lot
  de quatre, ou un kit complet, serait affiché pour une seule pièce.
- **Choisir la variante par similarité de texte avec le nom de la fiche.**
  Les libellés sont trop courts et trop bruités (« 1PCS KV2550 Blue »). Une
  similarité sans règle par axe aurait reproduit les erreurs de l'audit.

## Conséquences

- Les 40 offres fausses ont été retirées et enregistrées comme
  correspondances refusées, pour que les propositions hebdomadaires ne les
  ramènent pas.
- Une offre de variante coûte un appel SKU par jour et par annonce. Les
  appels sont limités par le budget du rafraîchissement
  (`src/server/market-offer-refresh/refresh-plan.ts`).
- Moins d'offres sont proposées, mais chaque prix affiché comme exact est
  celui de la pièce. Une fiche peut n'avoir aucune offre plutôt qu'une
  offre fausse.
- Les axes de variante doivent suivre les nouvelles catégories. Un axe mal
  lu (« KV1750 » pris pour une autre valeur) se corrige dans
  `variant-axes.ts`, avec un test.
