# Test de l'Advanced API AliExpress (2026-10-12)

L'application d'affiliation a maintenant accès à l'Advanced API (hot products
et smart match). L'accès SKU n'est pas encore accordé et n'a pas été testé.

Tout le test est en lecture seule :
- aucune écriture en base ;
- base locale lue pour le catalogue et les annonces connues : offres
  publiques, propositions de `private.component_offer_matches`, produits
  fournisseur en staging ;
- environ 230 appels, au moins 1,1 s entre deux appels, aucun refus pour
  dépassement de débit ;
- les scripts de sonde sont restés hors du dépôt.

Les « 7 éléments sans prix » le sont dans le cloud. En local, certains ont
encore une offre : leurs annonces connues sont exclues de la comparaison,
comme le fait `scripts/match-catalog-offers.ts`.

## 1. Endpoints et paramètres (vérifiés en direct)

Même transport que l'API de base : `POST https://api-sg.aliexpress.com/sync`,
signature `sha256` (`buildAliExpressSignedRequest`), aucun `access_token`.

### `aliexpress.affiliate.hotproduct.query`

| Paramètre | Valeur testée | Effet observé |
|---|---|---|
| `keywords` | « fpv motor »… | filtre faible (voir §2) |
| `category_ids` | `200001385` | réduit le bruit hors RC |
| `page_no`, `page_size` | 1–2, 50 | ≤ 50 par page, souvent 40–49 (dédoublonnage côté AliExpress) |
| `sort` | `LAST_VOLUME_DESC` | accepté, trie par ventes récentes |
| `target_currency` | `EUR` | `target_sale_price` en EUR |
| `target_language` | `EN` | **à garder en `EN`** : `FR` traduit les titres, or notre score est calé sur les titres anglais |
| `ship_to_country` | `FR` | accepté (le total passe de 2 947 à 2 708 pour « fpv motor ») |
| `tracking_id` | le nôtre | liens `promotion_link` affiliés |

Réponse :
- chemin : `aliexpress_affiliate_hotproduct_query_response.resp_result.result.products.product` ;
- mêmes champs que `product.query`, plus `hot_product_commission_rate` ;
- `sale_price` reste en CNY, seul `target_*` est en EUR ;
- `total_record_count` n'est pas fiable : il vaut 0 en page 2 alors que la
  page est pleine.

### `aliexpress.affiliate.product.smartmatch`

- `device_id` est **obligatoire** : sans lui, l'API renvoie l'erreur
  `MissingParameter`.
- Paramètres acceptés sans erreur : `country`, `target_currency`,
  `target_language`, `tracking_id`, `product_id`, `keywords`, `page_no`,
  `app`, `device`, `site`, `user`.
- Réponse : `resp_result.result` = `{ current_page_no, products }`, sans
  aucun total. Elle contient 5 à 18 produits avec les champs de hot
  products, et les URLs portent `affLog=api_smart_match`.
- **`keywords` est ignoré** : « T-Motor F60 Pro V 1950KV », « GNB 1300mAh 6S »
  et « fpv » renvoient la même liste (ventilateurs, pinces, flux de soudure).
- `fields` est ignoré.
- **`product_id` ne sert qu'à choisir la catégorie de premier niveau.** Une
  annonce FPV (catégorie « Jouets et loisirs ») renvoie des jouets
  anti-stress et de la vaisselle Pokémon. Le résultat est identique pour
  deux produits différents et pour deux `device_id` différents.

### `aliexpress.affiliate.category.get`

- 564 catégories, sur deux niveaux seulement.
- Le FPV est sous `26` Jouets et loisirs › `200001385` Jouets télécommandés,
  une catégorie partagée avec les voitures, avions et bateaux RC.
- Sur nos 304 annonces en staging, la moitié seulement (151) est dans cette
  catégorie. Les autres sont dispersées : Appareil photo (18), Instruments de
  musique (12), Instruments de mesure (8)…
- Un filtre `category_ids=200001385` ferait donc perdre la moitié des
  annonces FPV. On ne peut l'utiliser qu'en exploration, jamais pour le
  rattachement.

## 2. Hot products sur les catégories FPV

Requêtes :
- une requête par catégorie du catalogue (14), sur 2 pages de 50 ;
- paramètres : `category_ids=200001385`, `LAST_VOLUME_DESC`, EUR, EN, FR ;
- résultat : 1 006 lignes, 836 annonces uniques, 141 annonces revenues dans
  plusieurs requêtes.

### Pertinence

**Le monde FPV est respecté** : seules 9 annonces sur 1 006 (≈ 1 %) sont
clairement hors FPV (voiture RC, avion, jouet). **La catégorie demandée ne
l'est pas.** Mesure avec notre classificateur `classifyFpvProduct` :

| Requête | Annonces | Même catégorie | Autre catégorie FPV | Inconnu / ambigu |
|---|---|---|---|---|
| moteurs | 95 | 45 % | 21 | 31 |
| antennes | 61 | 41 % | 25 | 11 |
| VTX | 73 | 74 % | 5 | 14 |
| frames | 96 | 56 % | 10 | 32 |
| FC | 94 | 18 % | 13 | 64 |
| ESC | 83 | 19 % | 0 | 67 |
| stacks | 78 | 0 % ¹ | 2 | 76 |
| batteries | 96 | 55 % | 10 | 33 |
| caméras | 68 | 26 % | 23 | 27 |
| récepteurs | 88 | 84 % | 3 | 11 |
| hélices | 97 | 69 % | 6 | 24 |
| GPS | 61 | 74 % | 4 | 12 |
| buzzers | 11 | 9 % | 3 | 7 |
| **Total** | 1 006 | **46 %** | 129 | 410 |

¹ Le classificateur classe volontairement les stacks en « ambigu ».
Relecture à la main : les requêtes stacks, ESC et FC renvoient bien des
stacks, des ESC et des FC dans leur grande majorité.

La pollution entre catégories vient du tri par volume. Les meilleures ventes
remontent dans toutes les requêtes :
- le VTX B-CUBE dans « motor », « flight controller » et « lipo battery » ;
- le moteur Axisflying BANDO 2207 dans « frame », « FC » et « propeller » ;
- les hélices Gemfan dans « motor ».

Les mots-clés ne font qu'un filtre lâche. Il faut toujours reclasser chaque
annonce, avec le classificateur puis notre score.

Autres limites :
- les catégories « air unit numérique » et « buzzer » sont presque vides
  (5 et 11 annonces) ;
- les volumes (`lastest_volume`) sont modestes : 300 ventes récentes au
  maximum.

### Ce que hot products révèle

- **5 annonces sur 836 seulement sont déjà connues** par identifiant.
- **61 annonces sont probablement de nouvelles offres pour un élément déjà
  au catalogue** (score ≥ 0,5). 34 ont un score ≥ 0,85 et 13 nomment
  exactement l'élément. Ces 13 sont comptées **sans** le contrôle de prix :
  aucune ne serait rattachée automatiquement sans passer par la règle
  0,6–1,5 ×. Exemples :
  - Caddx Ratel Pro (191 ventes récentes, 38,59 €) ;
  - RushFPV Cherry II (42 ventes) ;
  - Caddx Ratel 2 (40 ventes) ;
  - Foxeer Lollipop 4 Plus ;
  - Axisflying Manta5 SE V2 ;
  - SoloGood F722 60A ;
  - SpeedyBee F405 Mini.
- **Produits absents du catalogue**, regroupés par marque. Les volumes
  cumulés suivent ; la liste priorisée est au §4.
  - hélices Gemfan : 55 annonces, 2 584 ventes ;
  - moteurs RCinPower : 272 ventes ;
  - moteurs Axisflying BANDO : 202 ;
  - stacks et FC DAKEFPV : 346 ;
  - ESC Skystars : 95 ;
  - récepteurs ELRS DAKEFPV : 79 ;
  - VTX B-CUBE : 75.

## 3. Smart match sur 15 composants

Composants testés :
- les **7 éléments sans prix** : Gens Ace 1300 6S, GNB 1300 6S, DJI O4 Air
  Unit Pro, UWY BN-880Q, BZGNSS BZ-251, HGLRC Hammer Mini U.FL, HGLRC Zeus
  F722 ;
- **8 témoins**, un par catégorie : TATTU R-Line 5.0 1550, SpeedyBee BLS
  55A, RunCam Phoenix 2 SP, FlyFishRC Volador II VX5 O4, T-Motor Velox
  V2306 V3 1950KV, DALPROP SpitFire T5147.5, BETAFPV SuperP ELRS, TBS Unify
  Pro32 Nano.

Pour chacun, trois sources ont été comparées :
1. notre recherche actuelle : `product.query`, 3 variantes de mots-clés,
   20 résultats ;
2. hot products : mêmes mots-clés, 50 résultats ;
3. smart match : mots-clés et `product_id` de l'annonce connue.

Tout a été noté avec notre score (`scoreCatalogListing` ou
`scoreAntennaListing` + `withPriceCheck`).

### Smart match : inutilisable pour le rattachement

- Environ 180 produits renvoyés, **1 seul pertinent** : une TATTU R-Line 5.0
  multi-capacités à 23,19 €, score 0,90, à valider. C'est un hasard : le
  `product_id` de la batterie a orienté le flux vers la catégorie RC.
- Aucun des 7 éléments sans prix n'obtient un seul résultat utile.
- Smart match est un flux de recommandations pour un appareil, pas un
  rapprochement de produit.

### Hot products contre recherche actuelle

| Élément | Recherche actuelle (nouvelles retenues) | Apport propre de hot products |
|---|---|---|
| Gens Ace 1300 6S | 0 | 0 |
| GNB 1300 6S | 0 | 0 |
| DJI O4 Air Unit Pro | 2 (accessoires) | **1 utile** : 1005013139022615, 182,99 € (« For DJI O4 Air Unit Pro… »), + 5 accessoires |
| UWY BN-880Q | 0 | 0 |
| BZGNSS BZ-251 | 0 | 0 |
| HGLRC Hammer Mini U.FL | 5 (multi-connecteurs, 0,70) | 0 |
| HGLRC Zeus F722 | 2 (stacks F728, pas le FC seul) | 0 |
| TBS Unify Pro32 Nano | 11 | 2, à 150–173 € (3 × le prix, hors norme) |
| T-Motor Velox V2306 V3 | 19 (multi-KV) | 2 (multi-KV, dont un lot de 4) |
| RunCam Phoenix 2 SP | 17 | 1 (V5, 23,59 €) |
| les 5 autres témoins | 4 à 13 | 0 |

Sur 15 éléments, hot products n'apporte que **3 annonces plausibles** :
O4 Air Unit Pro, Phoenix 2 SP V5 et Velox multi-KV. Toutes sont servies par
le détail produit `country=FR`. Deux ne sont pas exclusives à hot products :
- la RunCam apparaît en 22ᵉ position de la recherche avec 50 résultats ;
- la TBS apparaît en 8ᵉ position.

Seule l'O4 Air Unit Pro est vraiment ratée. Avec son nom, la recherche
renvoie surtout des frames, drones et accessoires « O4 ». Il faut un
mot-clé descriptif (« O4 Air Unit Pro Digital HD Video Transmission ») pour
la trouver. Hot products la trouve parce qu'il élimine ce bruit.

### Ce que nous ratons vraiment, et pourquoi

Avec des mots-clés plus courts, testés sur les deux endpoints, la recherche
de base trouve des annonces que nous ratons aujourd'hui. Toutes sont
servies `country=FR` :

- **BZGNSS BZ-251** : 48 résultats pour « BZ-251 » seul, contre 0 pour
  « BZGNSS BZ-251 M10 QMC5883L ». Exemples :
  - 1005013284583500, 18,29 € ;
  - 1005012782530359, 19,59 € ;
  - 1005012824190070, 26,59 €.

  Notre score les note 0,67 seulement : le titre dit « QMC5883 », pas
  « QMC5883L ».
- **GNB 1300 6S** : deux annonces multi-variantes contiennent la 1300 6S
  120C :
  - 1005009437732752, 25,79 € (« 1100/1300/1500/1850mAh ») ;
  - 1005007989311419, 26,79 € par 2.

  Notre score les **écarte**. Il lit une liste de capacités séparées par
  « / » ou par des espaces comme une autre valeur seule (« autre mAh
  (1850) »), alors qu'il reconnaît bien la même forme pour les cellules
  (« parmi 4/6 cellules »).
- **DALPROP SpitFire T5147.5** (témoin) : la recherche « Dalprop Spitfire »
  trouve 4000621068250, 22,99 €, un lot de 24 pièces, absent de nos
  annonces.
- **Sans résultat, quels que soient les mots-clés** :
  - Gens Ace 1300 6S : seulement des chargeurs et des 1450/1800 mAh ;
  - UWY BN-880Q : aucune annonce UWY ;
  - Hammer Mini U.FL : seulement des annonces multi-connecteurs déjà vues ;
  - Zeus F722 seul : seulement des stacks F728.

  Pour ces quatre, l'absence est réelle côté programme d'affiliation.

### Fiabilité de notre score sur ces nouvelles sources

- **Accessoires pour DJI O4 notés 1,00** : frames, supports, nacelle, ESC
  « for DJI O4 ». Le signal « for <marque> » les envoie bien en validation.
  Le score devrait pourtant les écarter : les mots frame, mount, gimbal,
  canopy et ESC ne sont pas des mots d'accessoire pour un système vidéo.
- **Mot de famille strict** : « QMC5883 » ≠ « QMC5883L ». Les titres Gemfan
  « 51433 » sans « Hurricane » restent sous 0,5 face à « Hurricane 51433 ».
- **Listes de mAh non reconnues comme multi-variantes** : cas GNB ci-dessus.
- Le contrôle de prix fait son travail : TBS à 150 € pour 46,59 € connus.

## 4. Bilan et intégration

### Ce que chaque fonction apporte

| Fonction | Rattachement d'offres | Découverte de produits |
|---|---|---|
| Smart match | **rien** (mots-clés ignorés, `product_id` = catégorie seulement) | rien |
| Hot products | faible : 1 annonce vraiment ratée sur 15 éléments (O4 Pro), moins de bruit sur les requêtes encombrées | **utile** : meilleures ventes FPV, ≈ 1 % hors FPV, 61 nouvelles offres probables pour des éléments existants |
| (pour comparaison) mots-clés courts + 50 résultats avec l'API de base | **le gain principal** : BZ-251 ×3, DALPROP, GNB (après correction du score) | — |

### Intégration proposée (rien n'est fait)

**Rattachement** (`scripts/match-catalog-offers.ts`), dans cet ordre de
rendement :

1. Ajouter une variante courte « code modèle » : `BZ-251`,
   `Dalprop Spitfire`, `O4 Air Unit Pro`, sans connecteur ni suffixe
   technique. Passer `pageSize` de 20 à 50.
2. Corriger le score :
   - listes de mAh (`1100/1300/1500mAh`, `1100mAh 1300mAh`) traitées comme
     multi-variantes ;
   - mots d'accessoire pour les systèmes vidéo numériques (frame, mount,
     gimbal, canopy, ESC) ;
   - tolérance d'un suffixe de lettre sur un mot de famille (QMC5883 /
     QMC5883L).

   Tester ces corrections sur des titres réels, comme pour les gardes
   actuelles.
3. Ajouter hot products comme **source secondaire de candidats** :
   - un appel `hotproduct.query` par variante de mots-clés ;
   - sans `category_ids`, puisque la moitié de nos annonces n'y est pas ;
   - `EN`, `EUR`, `ship_to_country=FR` ;
   - résultats fusionnés par `product_id` avec la recherche ;
   - même score, même contrôle de prix, mêmes règles de décision ;
   - la source notée dans `score_details` (`via: "hot"`) pour mesurer son
     apport réel dans `/review/offers`.

   Coût : 1 appel de plus par variante, soit au plus 3 par élément.
4. Ne pas intégrer smart match.

Les candidats passent toujours par notre score de confiance et par ta
validation. Le seuil automatique ne change pas (≥ 0,85, nom exact, prix dans
0,6–1,5 ×).

**Découverte pour les prochains lots** : un passage hebdomadaire en lecture
seule.
- Requête : hot products par catégorie, `category_ids=200001385`,
  `LAST_VOLUME_DESC`, 2 pages.
- Filtrage : on écarte les annonces dont le classificateur ne retrouve pas
  la catégorie demandée, les identifiants déjà connus, et celles qui ont un
  score ≥ 0,5 face au catalogue (ce sont des offres existantes, à envoyer au
  rattachement).
- Sortie : une liste à relire, sans aucune écriture.

### Liste priorisée pour les prochains lots

Les volumes sont des ventes récentes (`lastest_volume`) des annonces hot
products. Ce ne sont pas des caractéristiques vérifiées. Chaque produit
passe par l'import normal, avec validation des specs à la source.

1. **Hélices Gemfan** : 55 annonces, environ 2 600 ventes, alors que le
   catalogue n'a que 4 Gemfan.
   - Gemfan : Hurricane 2023, 1219S, 65mmS, Floppy Proppy F5135,
     Windancer 3028, 3016, D51 2020 ;
   - autres marques : HQProp T63MMX6, Emax Avan Flow.
2. **Moteurs** :
   - Axisflying BANDO 2207 1960KV ;
   - RCinPower GTS V3 0802 / 1303 et GTS V4 2207 ;
   - T-Motor F60 Pro V ;
   - Retek LN2207.
3. **Stacks et FC** :
   - DAKEFPV F722 / H743 / F405 (346 ventes) ;
   - Skystars F405 Mini HD2 + KM35 ;
   - SpeedyBee F405 V5 ;
   - SEQURE H743 V2 + E70 G2 ;
   - Matek H7A3-SLIM.
4. **ESC 4-en-1** : Skystars KM55A V2, AM60, KO45/KO55.
5. **Récepteurs ELRS** :
   - DAKEFPV double bande ;
   - SpeedyBee Nano double bande ;
   - BETAFPV Nano ;
   - Happymodel EP1 ;
   - RadioMaster Nano double bande.
6. **VTX analogiques** :
   - B-CUBE 2,5 W ;
   - RUSH Tank Max Solo, Tiny Tank ;
   - GEPRC Maten 2,5 W ;
   - AKK TX5000AC.
7. **GPS** :
   - NewBeeDrone M10Q ;
   - Foxeer M10Q-180/250 ;
   - Matek M10Q-5883 ;
   - Beitian BH-182/222Q/252Q.
8. **Caméras** : Axisflying C2, RunCam Racer Nano 4, Foxeer Cat 4.
9. **Frames** : TBS Source One V6, BETAFPV Air65 II.
10. **Batteries** : GNB 2S–6S 650/850 mAh, Sunpadow 6S 5100. Les TERANTY
    sont surtout vendues pour voitures RC et sont à écarter.

**Offres à rattacher en priorité** : il suffit de relancer le rattachement
sur les éléments existants vus en hot products (Caddx Ratel Pro et Ratel 2,
RushFPV Cherry II, Foxeer Lollipop 4 Plus…). Cela ne demande pas de
nouvelle source.
