# Rattachement d'offres : corrections après le test de l'Advanced API (2026-10-13)

Suite de `docs/aliexpress-advanced-api-test-2026-10-12.md`.

Périmètre :
- base **locale** uniquement ;
- le cloud n'est ni lu (la clé publique n'est pas sur cette machine) ni
  écrit ;
- rien n'est poussé.

## 0. Les 14 rattachements automatiques publiés (lecture seule)

Les 14 sont dans `scripts/cloud/catalog-2026-10-08.sql`. Pour chacun, j'ai
relu le détail produit `country=FR` du jour et les images des cas douteux.

**Aucun n'est un accessoire.** Chaque titre et chaque image montre le
produit lui-même.

| Élément | Annonce | Constat |
|---|---|---|
| **TBS Source One V5** | 1005010480788252, 104,99 € | **Suspect : copie probable.** Vendeur « 3D-Accessories Store », annonce classée « Instruments de mesure », titre « (HKFPV) Black Sheep… », images avec filigrane WhatsApp, prix double de l'autre offre (53,39 €). C'est une frame 5″, pas un accessoire. |
| SpeedyBee F7 V3 BL32 50A Stack | 1005012684035374 | Plus servie par l'API aujourd'hui ; le job quotidien la passera en indisponible. |
| Diatone Mamba Ultras U.FL | 1005009356270589, 9,79 € | Boutique officielle Diatone, image conforme. Le prix vaut 2,8 × l'autre offre (3,49 €), et c'est plutôt celle-ci qui est à vérifier. |
| les 11 autres | — | conformes |

À relire hors de ces 14 : une acceptation **manuelle** dit « IFlight XING2
2306 … Brushless Motor **Replacement Rotor Bell** ». C'est peut-être une
cloche de rechange, pas le moteur.

## 1–4. Corrections

### Score (`src/server/offer-matching/catalog-offer-matching.ts`)

- **Listes de valeurs à unité commune** (« 1100/1300/1500/1850mAh »,
  « 1750/1950KV », « 45/60A ») : chaque valeur est lue comme une variante de
  l'annonce. Une liste sans la valeur de l'élément reste « autre valeur ».
- **Équivalences de noms par liste explicite** (`FAMILY_EQUIVALENTS`) :
  - QMC5883L = QMC5883 ;
  - LiHV = HV.

  Il n'y a aucune tolérance générale : F722 ≠ F722S, V3 ≠ V3S,
  BZ-251 ≠ BZ-251S (testés).
- **Accessoires et autres pièces** :
  - nouveaux mots d'accessoire : mount, gimbal, canopy, heat sink,
    cooling fan ;
  - pour les systèmes vidéo numériques, les autres pièces sont frame,
    stack, ESC, FC, moteur, hélice et antenne ;
  - une annonce qui contient un mot d'accessoire ou une autre pièce voit
    son score **plafonné à 0,6** : elle reste dans la file, jamais haut ;
  - pour un **système vidéo**, le plafond est **0,5**, sous le seuil de
    validation : l'annonce est écartée ;
  - « for / compatible with / supports <marque> » avec un accessoire ou une
    autre pièce : écartée.

  Pourquoi deux plafonds : sur les 87 rattachements que tu as validés, une
  vraie frame GEPRC Mark5 porte « Replacement Accessories » dans son titre.
  Écarter tout accessoire partout l'aurait perdue.
- **Révision « V1.1 »** comptée comme une autre génération. La TBS Unify
  Pro32 Nano « V1.1 » était rattachée automatiquement.
- **Modèle voisin dans l'annonce** (`otherModel`) : mêmes lettres, autant de
  chiffres, un autre numéro, par exemple « RP1 RP2 RP3 » pour un RP1, ou
  « V2207 /V2306 » pour un V2306. Le rattachement automatique est bloqué.
  « F722 » dans un titre de stack « F7 V3 » n'est pas un voisin de F7 (testé).
- **Mots à tiret lus aussi en parties** : « M100-mini » nomme une Mini.
- **Récepteurs** : une antenne nommée *avant* le récepteur est une autre
  pièce. Cela vise les antennes T « for TBS Crossfire … RX Receiver ». Un
  « Receiver with T-Antenna » reste rattachable automatiquement.

Tests : `catalog-offer-matching.test.ts` couvre tous ces cas, sur des
titres réels du 12 octobre. La suite complète passe (5 483 tests).

### Recherche (`scripts/match-catalog-offers.ts`)

- **4ᵉ variante de mots-clés, courte** :
  - le code du modèle seul quand il en est un (« BZ-251 », « BN-880Q ») ;
  - sinon la marque + le premier mot du modèle (« DALPROP SpitFire »,
    « GNB 1300mAh ») ;
  - une valeur avec unité n'est jamais un code (« 1300mAh », « 2.5dBi »).
- **50 résultats par recherche** au lieu de 20. Toutes les variantes sont
  interrogées : l'ancien arrêt à 10 résultats bruts n'existe plus.
- **Hot products en source secondaire** :
  - mêmes mots-clés, même score, même contrôle de prix ;
  - la source est notée `via: "hot"` dans `score_details` et affichée dans
    `/review/offers` ;
  - une annonce trouvée **seulement** par hot products n'est **jamais**
    rattachée automatiquement : elle attend ta validation, même à 1,00 ;
  - côté client : opération `searchHotProducts`, mêmes paramètres de marché
    que la recherche, enveloppe `aliexpress_affiliate_hotproduct_query_response`
    (testée).
- **Départage des égalités** : beaucoup d'annonces sont notées 1,00. Passent
  d'abord celles sans autre version, édition, lot ou pièce, puis le prix le
  plus proche du dernier connu.
- Pas de smart match.

Coût : 8 appels par élément (4 variantes × 2 sources), à 1 par seconde.

## Mesure avant / après sur les 15 composants

Méthode :
- `scripts/match-catalog-offers.ts` en simulation, toutes les propositions
  conservées (`--keep 50`) ;
- « avant » : version du commit `7eaf05b` ;
- « après » : score et recherche définitifs, avec les offres connues avant
  cette session (celles créées par l'étape 5 sont ignorées pour que la
  comparaison reste juste).

| Élément | Avant : auto / à valider | Après : auto / à valider |
|---|---|---|
| Gens Ace 1300 6S 75C | 0 / 0 | 0 / 0 |
| GNB 1300 6S 120C LiHV | 0 / 0 | 0 / 0 |
| **DJI O4 Air Unit Pro** | 0 / 5 (accessoires : filtres, ESC) | **0 / 1, l'unité elle-même** (hot products, 167,99 €) |
| UWY BN-880Q | 0 / 0 | 0 / 0 |
| **BZGNSS BZ-251** | 0 / 0 | **3 / 5** (3 BZ-251 M10 à 17–19 €) |
| HGLRC Hammer Mini U.FL | 0 / 0 | 0 / 6 (annonces multi-connecteurs, 0,70) |
| HGLRC Zeus F722 | 0 / 2 (stacks à 1,00) | 0 / 2 (stacks plafonnés à 0,60) |
| TATTU R-Line 5.0 1550 | 1 / 0 | 1 / 0 |
| SpeedyBee BLS 55A | 0 / 13 (stacks à 1,00) | 0 / 19 (stacks à 0,60 ; en tête, l'ESC seul à 0,83) |
| RunCam Phoenix 2 SP | 3 / 9 | 5 / 33 |
| FlyFishRC Volador II VX5 O4 | 2 / 2 | 2 / 5 |
| T-Motor Velox V2306 V3 | 0 / 19 | 0 / 32 (multi-KV, voisins V2207 signalés) |
| **DALPROP SpitFire T5147.5** | 0 / 0 | **0 / 1** (lot de 24, 23,19 €) |
| BETAFPV SuperP | 3 / 8 | 3 / 11 |
| TBS Unify Pro32 Nano | 1 / 9 (en tête : V1.1 à 80 €, HGLRC Zeus Nano) | 1 / 34 (en tête : l'annonce exacte à 48–55 €) |
| **Total** | **10 / 67** | **15 / 149**, dont 6 via hot products |

Le script ne garde par défaut que **3 propositions par élément** : la file
ne reçoit donc qu'une petite partie de ces 149.

Ce que ça change :
- de nouvelles annonces pour BZ-251, DALPROP et l'O4 Air Unit Pro ;
- les accessoires O4 disparaissent ;
- les stacks proposés pour un FC ou un ESC seul descendent à 0,60 ;
- l'annonce exacte passe devant les variantes à égalité de score.

Toujours sans annonce : Gens Ace 1300 6S, UWY BN-880Q (aucune annonce
affiliée) et **GNB 1300 6S**. Les listes de mAh sont maintenant lues, mais
l'annonce « 1100/1300/1500/1850mAh » ne dit pas « HV » : il lui manque le
mot de famille LiHV, son score reste à 0,30 et elle reste écartée. Je n'ai
pas affaibli le mot de famille pour la faire passer.

## 5. Relance du rattachement (base locale, `--apply`)

Cibles (61 éléments) :
- les 25 éléments sans offre proposable FR en **local**, surtout des
  antennes du lot MMCX ;
- les 7 éléments sans prix dans le cloud ;
- les 30 éléments concernés par les 61 offres repérées en hot products.

`--without-cloud-offers` n'a pas pu servir : la clé publique cloud n'est pas
sur cette machine. À relancer avec elle pour la liste exacte du cloud.

Résultat :
- **37 rattachements automatiques**. 42 ont été faits par le lancement ; j'en
  ai relu les 42 et **défait 5** : leur offre locale est supprimée et la
  proposition est repassée en attente.
  - HGLRC « M80 /M80-Pro /M100-mini /M100-Pro » ;
  - 3 RadioMaster « RP1 RP2 (RP3) » ;
  - Foxeer Reaper Extreme (« Long-Range »).

  Ces cas ont donné les règles « modèle voisin » et « mot à tiret ».
- **62 propositions** du lancement, dont 9 via hot products.
- **Les 61 offres hot products** :
  - 4 étaient déjà connues après le lancement ;
  - les 57 autres ont toutes été vérifiées au détail produit `country=FR`,
    et toutes sont servies ;
  - 7 ont été écartées par le score ;
  - **50 ont été proposées**, jamais en automatique, avec `via: "hot"`.
- **`/review/offers` : 117 propositions en attente**, dont 59 via hot
  products. La page affiche « trouvée par hot products » pour celles-ci
  (rendu vérifié sur le serveur de dev : HTTP 200, 59 mentions).
- Les scores des propositions de la session ont été recalculés avec le score
  définitif (4 mises à jour, statut inchangé).

Rien n'est parti vers le cloud. Pour publier les validations :
`scripts/export-catalog-cloud-sql.ts`, comme d'habitude.

## Limites restantes

- **Antennes à fréquence ponctuelle** : le Lollipop 4 Plus est au catalogue à
  « 5.75 GHz ». Toute annonce « 5.8G » est donc écartée pour « autre bande »
  (5 annonces hot products). C'est le score des antennes ou la donnée du
  catalogue qui est à revoir ; je n'ai touché à aucun des deux.
- **BETAFPV « SuperP 14CH SuperD »** (63,39 €) est rattachée automatiquement,
  avant comme après. Elle nomme deux récepteurs, mais sans code chiffré, donc
  la règle « modèle voisin » ne la voit pas. À relire.
- **Puissance multiple d'un VTX** : « 1.8W/2.5W » n'est pas une unité du score
  (Foxeer Reaper Extreme à 74,39 €, rattachée automatiquement).
- **Annonces « Replacement Accessories »** : hors systèmes vidéo, elles sont
  plafonnées à 0,60 et ne seront plus jamais automatiques.
