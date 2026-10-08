# Offres manquantes du catalogue existant (2026-10-08)

État du cloud le 2026-10-08 : **27 éléments** (24 composants, 3 stacks) sans
aucune offre proposable FR. 11 ne figuraient pas dans la liste attendue ; leurs
offres sont passées « indisponibles » entre le 28 sept. et le 4 oct., par le job
quotidien (3 réponses « introuvable » d'affilée), avant le déploiement de
`db32796`.

## 1. Les « introuvables » sont-ils réels ? (lecture seule)

Script : `scripts/probe-unavailable-offers.ts` (rien n'est écrit). Pour les
**39 offres indisponibles** du cloud (composants actifs et stacks), trois
signaux :

1. l'appel du job : détail produit de l'API affiliée, `country=FR` ;
2. le même appel sans pays ;
3. la page produit publique rendue dans Firefox sans tête : « page introuvable »
   ou bouton d'achat. Le HTML brut ne suffit pas, c'est une coquille JavaScript
   qui contient toujours le libellé « temporairement indisponible ».

AliExpress a bloqué le navigateur (« Click to feedback ») sur 9 pages, et à
nouveau sur un second essai avec 30 s d'intervalle.

| Résultat de la page | Offres | API FR | API sans pays |
|---|---|---|---|
| **Supprimée** (« la page… n'a pu être trouvée ») | 23 | introuvable (1 : erreur) | introuvable, erreur ; 1 trouvée (RP1 V2) |
| **En vente** | 2 | voir ci-dessous | |
| **Titre et prix affichés, sans bouton d'achat** | 5 | introuvable ou erreur | **trouvée** |
| Non vue (anti-robot) | 9 | introuvable | 6 introuvables, 2 trouvées, 1 erreur |

L'appel sans pays ne prouve pas qu'une annonce est en ligne : une RadioMaster
RP1 V2 servie sans pays a une page supprimée.

- **Diatone Roma F5 V2** : de nouveau servie par l'API avec `country=FR`
  aujourd'hui, et en vente. Le job la ranime seul : une réponse « trouvée »
  remet la série à 0 et l'offre en `unknown`
  (`nextOfferRefreshState`). Son prix reviendra au prochain passage (05:00 UTC).
- **Gemfan Windancer 5043** : en vente (3,29 €), mais l'API affiliée ne la sert
  ni avec ni sans pays. Elle n'est donc probablement plus promue par le
  programme d'affiliation : aucun lien affilié n'est possible, et ce n'est pas
  une réponse passagère de l'API.
- **Gens Ace, GNB, DJI O4 Air Unit Pro, GEPRC GEP-F405-HD V2, iFlight XING2
  1855KV** : l'API ne les sert pas pour la France mais les sert sans pays.
  La page affiche titre et prix sans bouton d'achat. L'explication la plus
  probable est une annonce en ligne mais **non livrable en France**. Je n'ai
  pas pu le confirmer : la mention de livraison n'a pas été capturée avant le
  blocage. Pour le marché FR, « indisponible » reste la bonne réponse.

**Conclusion : aucune réponse « introuvable » erronée n'a été observée.**
- Les échecs passagers de l'API (« Erreur API AliExpress distante ») sont déjà
  classés « non concluants » et ne comptent pas dans la série.
- Une annonce qui revient est ranimée automatiquement (cas Roma).
- La règle des 3 échecs n'a donc pas besoin d'être corrigée.

Amélioration possible, **non faite** : distinguer « retirée » de « non servie
pour ce marché ». Un 2ᵉ appel sans pays après un « introuvable » FR donnerait
un motif (`removed` / `not-for-market`) dans les logs du job. Ce motif ne
changerait rien à l'affichage, mais il dirait au rattachement s'il vaut la
peine de chercher une autre annonce (oui dans les deux cas aujourd'hui).

## 2. Rattachement des 27 éléments

`scripts/match-catalog-offers.ts --without-cloud-offers --apply` :
- cibles : les éléments actifs du cloud sans offre FR proposable, lus avec la
  clé publique ;
- recherche : API affiliée, marché FR, EUR ;
- écritures : base **locale** uniquement.

Les annonces déjà rattachées à l'élément ne sont jamais reproposées : une
annonce morte revient seule par le job.

**Score** : celui des antennes, généralisé dans
`src/server/offer-matching/catalog-offer-matching.ts` (testé sur des titres
réels). Les antennes gardent leur score (connecteur, polarisation, bande).
- marque obligatoire, sauf pièce « Générique » (jamais automatique) ;
- mots de famille (0,5) ;
- chiffres du modèle avec unité, sur les 0,5 restants : KV, mAh, cellules (S),
  taux C, ampères (A). Une autre valeur seule écarte l'annonce.

**Automatique seulement si** l'annonce nomme exactement l'élément, score ≥ 0,85,
et sans aucun des signaux suivants :
- autre génération (V3), autre version (Pro, Lite, Baby, Stubby) ;
- lot (4PCS) ;
- mot d'accessoire (filtre, bras de rechange…) ;
- autre pièce dans l'annonce (stack pour un FC seul) ;
- formulation « for / compatible with <marque> » ;
- **prix hors de 0,6–1,5 × le dernier prix connu**.

**Toujours écartées** :
- drone complet (PNP/BNF, « drone kit ») ;
- combo, sauf pour un stack ;
- puissance W/mW hors systèmes vidéo ;
- accessoire « for <marque> » ;
- frame d'une autre taille.

Ces gardes viennent de faux rattachements automatiques observés dans une
première simulation :
- filtre d'objectif DJI O4 ;
- bras de rechange Roma ;
- drone en kit « … SoloGood » ;
- stack GEPRC Taker pour le FC seul ;
- Baby Ratel 2 ;
- carte d'évaluation « Ratel 2 » à 155 € ;
- Source One V5 7" ;
- AXII 2 Stubby.

### Résultat

- **11 rattachements automatiques** (local) :
  - Foxeer Reaper F4 Mini 45A (×2) ;
  - SoloGood F722 60A (×3) ;
  - SpeedyBee F7 V3 (×2) ;
  - GEPRC GEP-F405-HD V2 ;
  - TBS Source One V5 ;
  - Foxeer Lollipop 4 Plus MMCX ;
  - Lumenier AXII 2 SMA.
- **45 propositions à valider** dans `/review/offers`, qui affiche maintenant
  tous les composants et les stacks : moteurs multi-KV, annonces multi-variantes,
  prix hors norme. La file compte 81 propositions avec celles du lot d'antennes.
- **Sans annonce retenue (7)** :
  - Gens Ace 1300 6S ;
  - GNB 1300 6S ;
  - buzzer générique ;
  - Diatone Roma F5 V2 (son annonce revient seule) ;
  - BZGNSS BZ-251 ;
  - UWY BN-880Q ;
  - HGLRC Hammer Mini U.FL.

  La recherche ne renvoie que des annonces déjà connues, ou aucune qui passe le
  score.
- Stacks : `private.component_offer_matches` accepte une cible stack (migration
  `20261008120000`). Valider insère dans `component_bundle_market_offers`.
  Vérifié au navigateur avec un vrai clic, puis annulé.
- Une offre rattachée est `unknown` (comme celles du job : la recherche prouve
  que l'annonce est servie, pas qu'elle est en stock).

## 3. Rattachement régulier (proposition, rien n'est planifié)

Une fois par semaine, **sur la machine qui porte la base locale** (la file de
validation et `/review/offers` n'existent qu'en local) :

```sh
node --env-file=.env.local --env-file=<clé publique cloud> --conditions=react-server --import tsx \
  scripts/match-catalog-offers.ts --without-cloud-offers --apply
```

- Cibles : les éléments qui ont perdu leur dernière offre proposable dans le
  cloud (lecture seule, clé publique).
- Automatique : seulement les correspondances exactes au bon prix (règle
  ci-dessus). Le reste attend la validation dans `/review/offers` : **aucun
  rapprochement incertain n'est validé automatiquement**.
- Relançable : une proposition déjà faite, acceptée ou rejetée n'est jamais
  recréée (`on conflict do nothing` sur élément × annonce × pays).
- Vers le cloud :
  `scripts/export-catalog-cloud-sql.ts --out scripts/cloud/<date>.sql`. Le
  fichier est idempotent et s'applique à la main.

Planification possible :
- un timer systemd utilisateur (`OnCalendar=Mon 09:00`, `Persistent=true`) ;
- ou un rappel hebdomadaire.

Je ne l'ai **pas** installée. Un job GitHub ne convient pas : il n'a pas accès à
la base locale où vit la file de validation.
