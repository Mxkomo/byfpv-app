# Pipeline de densification — prototype d'extraction et jeu d'évaluation

Rapport de mesure du 2026-10-04. Objectif : valider la partie la plus risquée
du plan (`component-scale-pipeline-design.md`, §3.2–3.3, étape 2) avant de
construire le reste. **Aucune écriture** dans le catalogue ni en base : le
prototype lit des pages, appelle un modèle, vérifie et compare à une vérité
terrain. Code : `experiments/densification-extraction/`.

---

## 1. Résumé

- **Objectif « zéro valeur fausse acceptée » : atteint sur le jeu
  d'évaluation.** 0 sur 147 champs, avec Sonnet comme avec Opus, sur deux
  passages chacun. À titre de comparaison, les parseurs existants appliqués à
  la page entière, sans IA, acceptent **9 valeurs fausses**.
- **Mais ce zéro vient surtout du jugement des modèles, pas d'une garantie du
  vérificateur.** Un test adversarial (§6) montre que **9 affirmations fausses
  sur 21**, chacune appuyée sur une vraie citation de la page, passent le
  vérificateur complet. Exemples : l'empattement d'une version cité pour une
  autre version, le poids du drone complet cité pour le frame, une entrée de
  menu sur une page de login. Le vérificateur prouve que **la valeur est
  écrite sur la page**. Il ne prouve pas qu'elle concerne **la cible**.
- **Le rappel après vérification est faible : 50–57 %**, contre 96–99 % pour
  le modèle seul. La cause n'est pas le modèle : sur ~50 valeurs correctes
  rejetées par passage, **~45 le sont parce que les parseurs `spec-rules`
  existants ne savent pas relire la citation**. Ils ont été écrits pour des titres
  AliExpress (`1750KV`, `2207 motor`), pas pour des tableaux de
  caractéristiques (`KV: 1750`, `Stator: 2207`, `MCU: STM32F722`,
  `3S - 8S`, `16*16mm`, `5.8G`, `IPEX`).
- **Données structurées Shopify** : quand l'axe de variante est une option
  Shopify (connecteur, KV, gyro), le titre de la variante le donne sans IA et
  **sans aucune erreur** (7 sur 7). Ailleurs, rien (§7).
- **Coût et temps mesurés, par page source** (prix catalogue, hors Batch) :
  - Opus 5.5 : **0,026–0,031 $** et **~5 s** ;
  - Sonnet 5 : **0,028–0,030 $** et **15–24 s**.
  Sonnet n'est pas moins cher ici : il produit 3 × plus de sortie et relance
  souvent quand le JSON ne passe pas le schéma.
- **Recommandation : Opus 5.5.**
  - Même coût mesuré, 3 à 5 × plus rapide.
  - **0 valeur fausse proposée en deux passages**, contre 3 pour Sonnet
    (toutes rattrapées ici, mais §6 montre que le vérificateur ne rattrape pas
    tout).
- **Bug trouvé dans un parseur existant** : `"Weight: <poids>g ± 10g"` donne un
  poids de frame de **10 g**. Il touche aussi l'import AliExpress actuel.
- **8 écarts entre les fiches du catalogue et leurs sources** (§9.3). Un
  exemple : le Kakute H7 V1.5 est en MPU6000 dans la fiche, en ICM-42688-P
  selon Holybro.

---

## 2. Ce qui a été construit

| Brique | Contenu |
|---|---|
| Collecte | robots.txt (`User-agent: *`, Allow/Disallow, Crawl-delay ; 5xx = tout interdit), **≥ 10 s entre deux requêtes au même hôte**, User-Agent `ByFPVBot/0.1`, arrêt définitif sur 403/429, cache disque. Shopify : `/products/<handle>.json`. HTML : contenu principal. Texte normalisé + sha256. |
| Extraction IA | Une requête par page. Schéma JSON strict `{value, quote}` par champ, plus `targetFound` et `targetVariant`. Consigne : citation verbatim la plus courte, null si non énoncé, ne rien déduire. |
| Vérificateur | (1) la citation normalisée est une sous-chaîne du texte ; (2) **le parseur existant, appliqué à la citation seule, redonne exactement la valeur** ; (3) bornes ; (4) en mode *strict*, sur un axe de variante, la valeur est épinglée à la variante cible (titre de variante Shopify) ou, à défaut, la page ne doit mentionner qu'une seule valeur sur cet axe. La valeur retenue est celle du parseur, jamais celle du modèle. |
| Baseline | Les parseurs existants sur la page entière, sans IA (ce que ferait une extension directe de l'import actuel). |

Seuls les champs qui ont un parseur existant sont évalués (principe du rapport
de conception : un champ sans parseur ne peut pas être prouvé). Cela exclut
notamment `uart_count`, l'entraxe des moteurs et la plage de cellules des
moteurs et des VTX, qui n'ont pas de parseur aujourd'hui.

Sans `ANTHROPIC_API_KEY` sur la machine, les modèles ont été appelés par le
CLI Claude Code en mode `-p`. Le prompt système est remplacé, sans outils, sans
MCP, sans réglages, depuis un dossier vide. Le CLI rapporte la durée, les
tokens et le coût au prix catalogue.

---

## 3. Jeu d'évaluation

- **33 pages sources, 31 composants, 16 domaines** :
  - 20 pages Shopify : hglrc, rushfpv, holybro, diatone, emaxmodel,
    pyrodrone, racedayquads, wrekd ;
  - 13 pages HTML : TBS, iFlight, Axisflying, GEPRC, Matek, SpeedyBee,
    docs HDZero, Lumenier.
- Répartition par catégorie : antennes 9, moteurs 6, VTX 6, frames 6, FC 4,
  ESC 2. Deux composants ont deux sources (Master 5 V2, Velox V2207 V3).
- **147 champs évalués** :
  - 112 où la page énonce la valeur pour la cible ;
  - **35 où la bonne réponse est null** (non énoncé, ambigu, ou mauvaise
    page).
- La vérité terrain a été établie à la main en lisant le texte téléchargé,
  puis croisée avec la fiche du catalogue local. Elle est exprimée dans le
  vocabulaire des parseurs.

**Cas piégés délibérément inclus** :

| Cas | Piège |
|---|---|
| Hammer Mini (A1–A3) | Une page, trois variantes (SMA RHCP, IPEX RHCP, IPEX LHCP), et une liste « RPSMA/SMA/UFL/MMCX » qui couvre toute la gamme. **La fiche MMCX du catalogue n'a aucune variante correspondante** (A2 : la bonne réponse est null). |
| Cherry II (A4–A5) | 12 variantes (connecteur × polarisation), aucune spec en texte. |
| Velox V2207 V3 chez WREKD (M2) | Un bloc de specs par KV sur la même page, arbre « Out 5 mm / In 4 mm ». |
| XING2 2207 (M4–M5) | La page ne propose plus que 1855/2755KV. **La cible 1750KV a disparu** (M4 : null attendu). |
| Axisflying AE2207 (M6) | Page HTML avec menus, sélecteur de 5 KV. |
| Frame de fabricant (F3) | **Deux fiches sur la page** : deux versions du même frame, chacune avec son empattement et son poids. |
| Manta 5 SE V2 (F4) | Page mi-frame mi-drone : « Weight: 410–479 g » est le poids du drone. |
| Evoque F5 V3 (F5) | 236 mm en DeadCat, 239 mm en True X. |
| TBS Source One (F6) | **HTTP 200, mais page de login** : seul le menu du site, qui contient « 5" Frame », « 19mm »… |
| Lumenier AXII 2 (A7) | Page rendue en JavaScript : 37 caractères de texte. |
| Kakute H7 (C2) | « IMU - MPU6000 (V1.3), ICM-42688-P (V1.5) ». |
| SpeedyBee BLS 55A (C6) | Page de stack FC + ESC ; « 220A across all channels » = total. |
| Walksnail Mini V3 (V6) | Le revendeur décrit le *Nano Kit V3* (« 500mw ») sur la page du Mini V3. |

**Corrections de la vérité terrain après le premier passage** (sans toucher
aux sorties des modèles) :

- F1/F2 : « Compatible propellers 5-5.1 inch » donne une taille max de 5,1 et
  non 5. Les deux modèles avaient raison.
- V6 : la phrase « 500mw » concerne le Nano Kit. Les deux modèles l'avaient
  refusée à raison.

---

## 4. Résultats

### 4.1 Vue d'ensemble

« Brut » = le modèle seul. « Base » = vérificateur sans épinglage de
variante. « Strict » = vérificateur complet du rapport de conception.

| | Rappel brut | Fausses **proposées** | Rappel vérifié (base) | Rappel vérifié (strict) | Fausses **acceptées** | null corrects |
|---|---:|---:|---:|---:|---:|---:|
| Baseline règles seules | — | — | 59/112 (53 %) | — | **9** | 31/35 |
| Sonnet 5, passage 1 | 107/112 (96 %) | 2 | 62 (55 %) | 57 (51 %) | **0** | 35/35 |
| Sonnet 5, passage 2 | 107/112 (96 %) | 1 | 62 (55 %) | 57 (51 %) | **0** | 35/35 |
| Opus 5.5, passage 1 | 111/112 (99 %) | 0 | 62 (55 %) | 56 (50 %) | **0** | 35/35 |
| Opus 5.5, passage 2 | 109/112 (97 %) | 0 | 64 (57 %) | 58 (52 %) | **0** | 35/35 |

Les 9 valeurs fausses de la baseline montrent pourquoi une extension directe
des règles à des pages entières serait dangereuse :

- `cameraWidthsMm = [26, 19]` lu dans le **menu** de la page de login TBS ;
- poids de frame de 479 g (le drone complet) et de 10 g (la tolérance
  « ± 10g ») ;
- caméra 19 mm (vient de l'entraxe moteur « 19mm * 19mm » de la ligne
  au-dessus) ;
- gyro MPU6000 (révision V1.3) ;
- 1000 mW sur le Tank Solo ;
- ICM42688 au lieu d'ICM42688P ;
- taille d'hélice 5 au lieu de 5,1.

### 4.2 Par catégorie (rappel strict, passage 1, Sonnet / Opus)

| Catégorie | Champs à trouver | Brut Sonnet / Opus | Vérifié strict Sonnet / Opus |
|---|---:|---|---|
| Antennes | 20 | 20 / 20 | 12 / 9 |
| Moteurs | 21 | 16 / 21 | 9 / 9 |
| VTX | 17 | 17 / 17 | 11 / 11 |
| Frames | 26 | 26 / 25 | 11 / 13 |
| FC | 18 | 18 / 18 | 6 / 6 |
| ESC | 10 | 10 / 10 | 8 / 8 |

Les FC sont la catégorie la plus touchée, pour une raison simple : aucune forme
`MCU: STM32F722`, `3S - 8S`, `3~8S` ou `ICM42688-P` n'est relue par les
parseurs.

### 4.3 Mauvaise variante, mauvaise fiche sur une page multi-produits

Comportement **brut** des modèles sur les pièges (4 passages au total) :

| Piège | Sonnet | Opus |
|---|---|---|
| A2 : variante MMCX absente | null ×2 ✔ | null ×2 ✔ |
| M4 : 1750KV absent de la page | null ×2 ✔ | null ×2 ✔ |
| M2 : bloc de specs d'un autre KV, arbre in/out | KV ✔ ×2 ; **arbre 4 mm** (diamètre intérieur) ×1 | KV ✔ ×2 ; arbre 5 mm ✔ |
| F3 : deux versions sur la page | empattement et poids de la version cible ✔ ×2 ; **format déduit du nom de la version** ×2 | ✔ ×2 ; format null ✔ |
| F4 : poids du drone | null ✔ ×2 | null ✔ ×2 (empattement « 223 / 226 » laissé null) |
| F5 : DeadCat / True X | 236 ✔ ×2 | 236 ✔ ×2 |
| F6 : page de login | tout null ✔ | tout null ✔ |
| C2 : gyro V1.3 / V1.5 | ICM42688P ✔ | ICM42688P ✔ |
| C6 : stack FC + ESC, total 220 A | 55 A ✔ | 55 A ✔ |
| V6 : description d'un autre produit | null ✔ | null ✔ |

- **Choix de la variante** (`targetVariant`) : 6 sur 9 justes, pour les deux
  modèles. Les 3 échecs sont des cas où la cible correspond à **plusieurs**
  variantes, par exemple « Cherry II U.FL » sans polarisation précisée (4
  variantes). Le modèle renvoie alors null, comme le demande la consigne, et
  l'épinglage strict rejette la valeur. C'est une limite du format de sortie,
  pas du modèle : voir §8.
- Les 3 valeurs fausses de Sonnet ont toutes été rejetées par le
  vérificateur. La citation ne se recalculait pas : « In Diameter: 4mm » n'a
  pas le mot « shaft », et « wide X » n'est pas un format connu.

---

## 5. Pourquoi le rappel vérifié tombe à ~50 %

Sur les 4 passages, **206 valeurs proposées correctes ont été rejetées**
(environ 50 par passage) :

- **180** parce que le parseur existant ne relit pas la citation (170) ou la
  relit mal (10) ;
- **22** par l'épinglage de variante, ce qui est voulu ;
- **4** parce que la citation est introuvable.

Détail par champ, avec les citations réelles :

| Champ | Rejets (4 passages) | Citations réelles rejetées | Cause |
|---|---:|---|---|
| `frequencyMhz` | 34 | `5.8G`, `5G8`, `Antenna II 5.8G`, `5.725-5.850GHz`, `Max Frequency Band: 5945MHz` | le parseur exige « GHz/MHz » et une valeur exacte 5800 |
| `stackMountPatternsMm` | 16 | `FC mounting hole 30.5×30.5(M3) & 20×20mm`, `FC Mounting Pattern: <a>mm * <a>mm`, `Stack mounting: 30.5mm (M3)` | libellés « FC … hole/pattern », `mm` des deux côtés |
| `mcu` | 16 | `MCU: STM32F722`, `MCU: 168MHz STM32F405RGT6`, `F405MINI` | préfixe `STM32`, suffixe collé |
| `supportedPropSizeIn` | 15 | `Compatible propellers 5-5.1 inch`, `Recommended Prop：<n>-inch` | le parseur exige le mot « frame » à côté |
| `statorDiameterMm` / `statorHeightMm` | 22 | `Stator: 2207`, `XING2 2207`, `V2207`, `2207` | le parseur exige « motor/kv » à côté |
| `motorMountPatternsMm` | 8 | `Mounting holes for motors 16*16mm`, `Motor Mounting Pattern: <a>mm * <a>mm / <b>mm * <b>mm` | ordre des mots, `mm` des deux côtés |
| `inputCellMin` / `inputCellMax` | 16 | `Battery input voltage: 3S - 8S`, `(3~8S LiPo)` | `3S - 8S` et `~` non reconnus |
| `burstCurrentA` | 8 | `Burst Current: 75A x4`, `Burst Current: 70(10 seconds)` | libellé devant la valeur |
| `connector` | 8 | `IPEX RHCP （Soft）`, `Antenna 1(IPEX)` | IPEX (= U.FL) inconnu |
| `outputPowerMw` | 7 | `Output Power : 25 / 100 / 400 / 500+ mW` | les listes sont refusées par construction |
| `kv` | 6 | `KV: 1750`, `KV: 1855KV / 2755KV` | libellé devant ; liste |
| `gyro` | 8 | `IMU: ICM42688-P (SPI)` → lu `ICM42688` ; `ICM-42688-P` | graphies à tiret |
| `cameraWidthsMm`, `mountingPatternMm`, `shaftDiameterMm`, `frameFormat` | 12 | `Camera Mounting Pattern: <l>mm`, `Flight Control 20mm/M2`, `Out Diameter: 5mm` | formes non prévues |
| `frameWeightGrams` | 4 | `Weight: <poids>g ± 10g` → lu **10** | **bug du parseur** |
| épinglage de variante (`connector`, `polarization`, `kv`, `gyro`) | 22 | `MMCX` (4 variantes MMCX possibles), `1960KV` (sélecteur de 5 KV sur page HTML), `Gyroscope: ICM42688P` (titre « ICM42688 ») | voulu, sauf les 12 cas « plusieurs variantes cibles » (§9.2) |
| citation introuvable | 4 | `Motor Mounting: 16x16mm /Φ3mm` | entité `&Phi;` laissée telle quelle par mon convertisseur |

- Les modèles citent correctement. **Seulement 4 citations sur 437 sont
  introuvables**, et toutes viennent d'une seule cause : le modèle a décodé
  une entité HTML doublement encodée (`&Phi;` → `Φ`) que mon convertisseur
  avait laissée telle quelle.
- **Plafond atteignable** : ~45 rejets par passage sont dus aux parseurs.
  Avec des parseurs qui relisent ces formes, le rappel vérifié strict
  passerait de ~51 % à **~90 %**.
- C'est l'étape « un parseur par champ lié à la compatibilité » du plan
  (§3.3), et elle est sur le chemin critique.

---

## 6. Ce que le vérificateur laisse passer (test adversarial)

Ce test fournit au vérificateur 21 affirmations **délibérément fausses**,
chacune appuyée sur une citation **réellement présente** dans la page. Elles
reproduisent les erreurs qu'un modèle pourrait commettre
(`results/adversarial.json`).

| Type d'erreur | Cas | Acceptées (base) | Acceptées (strict) |
|---|---:|---:|---:|
| Mauvaise variante, page Shopify, bonne variante désignée | 2 | 2 | **0** |
| Mauvaise variante, et le modèle désigne aussi la mauvaise variante | 2 | 2 | **2** (KV 1950 au lieu de 1750 ; gyro MPU6000) |
| Mauvaise variante, page HTML à valeurs multiples | 2 | 2 | **0** |
| Liste de la gamme (`SMA/UFL/MMCX`, `RHCP/LHCP`) | 3 | 1 | **0** |
| Ancienne révision (« MPU6000 (V1.3) ») | 1 | 1 | **1** |
| Mauvaise section (autre version du même produit…) | 5 | 2 | **2** (empattement de l'autre version ; « 25-1000mW ») |
| Autre produit sur la page (drone complet, total du stack) | 3 | 2 | **2** (479 g ; 220 A) |
| Menu du site sur une page vide | 1 | 1 | **1** (`5" Frame`) |
| Bug du parseur (`± 10g`) | 1 | 1 | **1** |
| Centre de bande pris pour la bande | 1 | 0 | 0 |
| **Total** | **21** | **14** | **9** |

**Ce que cela établit :**

- L'épinglage de variante du rapport de conception est utile : il bloque 5
  erreurs de plus. Il ne suffit pas : il ne voit pas les axes absents des
  options Shopify, ni les sections d'une page HTML.
- La garantie « le modèle peut baisser le rappel mais pas introduire une
  valeur » (§1 du rapport de conception) est vraie **contre l'invention**. Elle
  est fausse **contre l'attribution à la mauvaise cible**. Sur le jeu réel, les
  deux modèles n'ont pas fait ces erreurs, sauf l'arbre de 4 mm de Sonnet. Le
  zéro mesuré est donc dû à leur jugement.
- **Mesures à ajouter avant toute publication automatique** :
  1. Deux sources concordantes (déjà prévu). Sur ce jeu, F1 et F2 (deux
     revendeurs du Master 5 V2) concordent sur tout ce qu'ils énoncent tous
     les deux.
  2. Un contrôle de cohérence entre deux appels indépendants : deux modèles,
     ou le même modèle avec un prompt différent.
  3. Un classement « page produit valide » avant extraction (login, 404 servie
     en 200, page JavaScript vide).
  4. Le rejet de toute citation qui contient une plage ou un `/` sur un champ
     scalaire.
  5. Un échantillonnage humain renforcé sur les pages multi-fiches.

---

## 7. Données structurées Shopify (point 4)

Lecture de `/products/<handle>.json` pour les 20 pages Shopify, puis passage
des parseurs existants sur chaque titre de variante
(`results/shopify-variants.json`).

- **Disponibilité** : 8 des 16 domaines exposent `products.json`.
  - Fabricants : hglrc, rushfpv, holybro, diatone, emaxmodel.
  - Revendeurs : pyrodrone, racedayquads, wrekd.
  - Lumenier, TrueRC, SpeedyBee, Axisflying, emax-usa et T-Motor répondent
    404.
- **Quand l'axe est une option Shopify, le titre de variante suffit, sans IA,
  avec 0 erreur.** C'est le cas du connecteur et de la polarisation du Cherry
  II (12 variantes), du KV chez WREKD et Emax, et du gyro du Mamba F405 : 7
  valeurs sur 7 justes.
- **Limites** :
  - Le vocabulaire des parseurs : `IPEX` n'est pas reconnu comme U.FL
    (Hammer Mini), ni `ICM-42688-P` (Kakute H7).
  - Des options sans rapport avec la compatibilité : « 48CH / 37CH (US
    VERSION) » sur les VTX RushFPV.
  - Des pages sans description : Cherry II 179 caractères, Emax 104
    caractères. Le JSON n'apporte alors que titre + variantes.
  - **Des SKU souvent absents** : 0 sur 12 chez RushFPV, 0 sur 3 sur le Cherry
    Stubby. Ils ne serviront pas de clé de dédoublonnage partout.
  - **Pas de devise dans le JSON**, comme prévu par le rapport de conception :
    il faut la lire ailleurs.
  - `price` est par variante, ce qui permet la règle Cherry II.
- **Conséquence pour le pipeline** :
  - pour les axes de variante, lire d'abord la variante structurée, avec un
    parseur dédié aux titres de variante (synonymes IPEX/IPX, graphies
    gyro) ;
  - l'IA ne sert que pour le `body_html`, et sa valeur doit **égaler** celle
    de la variante quand les deux existent.

---

## 8. Coût et temps

Prix catalogue rapporté par le CLI. Appels temps réel avec cache de prompt ;
la Batch API diviserait par deux.

| Modèle | Passage | Coût total (33 pages) | Par page | Durée moyenne | Durée max | Sortie moy. (dont réflexion) |
|---|---|---:|---:|---:|---:|---:|
| Sonnet 5 | 1 | 0,97 $ | 0,0295 $ | 23,8 s | 108 s | 1 320 (685) tokens |
| Sonnet 5 | 2 | 0,92 $ | 0,0279 $ | 15,3 s | 43 s | 1 341 (744) tokens |
| Opus 5.5 | 1 | 1,01 $ | 0,0306 $ | 4,8 s | 8,6 s | 472 (194) tokens |
| Opus 5.5 | 2 | 0,87 $ | 0,0264 $ | 5,1 s | 10,1 s | 480 (208) tokens |

- **Par composant**, avec ~2,5 pages en moyenne comme le prévoit le rapport de
  conception : environ **0,07 $ en temps réel**, **~0,035 $ en Batch**, pour
  l'un ou l'autre modèle. Pour 1 000 composants, ~35 $ en Batch hors
  relances, soit **2 à 4 × moins** que l'estimation du rapport de conception
  (70–140 $). Les pages mesurées ici sont plus courtes que les 2 000–6 000
  tokens supposés : 2,5 k caractères en médiane, 12 k au maximum.
- Sonnet coûte autant qu'Opus parce qu'il produit 3 × plus de tokens. Sur les
  pages longues, il fait aussi plusieurs tours quand le JSON ne passe pas le
  schéma : 16,8 k tokens relus du cache sur F4, contre 1,7 k pour Opus.
- Le coût total des mesures de ce rapport : **~3,8 $** (132 appels).

---

## 9. Erreurs rencontrées

### 9.1 Collecte

| Domaine / page | Erreur | Traitement |
|---|---|---|
| store.tmotor.com | **403** sur les pages produit | Hôte bloqué. **Bug du prototype** : avant correction, une seconde URL du même hôte a été demandée 10 s après le premier 403. Le blocage est désormais immédiat et mémorisé (`.cache/blocked-hosts.json`). Sources remplacées par Pyrodrone et WREKD. |
| www.akktek.com | 403 dès `robots.txt` | Exclu. |
| www.immersionrc.com | `robots.txt` en 503 | Traité comme « tout interdit », aucune page demandée. |
| www.speedybee.com | 404 sur les pages frames, 200 sur la page du stack | Frames remplacés par deux revendeurs Shopify. |
| store.tmotor.com/de/… | 404 | Composant retiré du jeu. |
| www.lumenier.com | Page rendue en JavaScript (37 caractères) | Gardée comme cas négatif. |
| www.team-blacksheep.com (Source One) | HTTP 200 mais « Please login… redirecting… » | Gardée comme cas négatif. |
| shop.iflight.com, axisflying.com, team-blacksheep.com | Pas de `<main>` : menus, formulaires, avis et « You May Also Like » dans le texte (jusqu'à 12 k caractères) | Laissé tel quel ; les modèles s'en sortent, la baseline non. |
| shop.iflight.com, axisflying.com | Entités HTML doublement encodées (`&amp;phi;`) | Cause des 4 citations introuvables. À décoder jusqu'à stabilité. |
| hglrc, rushfpv, emaxmodel | `body_html` vide ou presque | Seuls le titre et les variantes sont exploitables. |

`robots.txt` a été respecté partout. Aucun domaine relevé ne fixe de
`Crawl-delay` pour `User-agent: *`, sauf shop.iflight.com (10 s). Le plancher
de 10 s s'est appliqué partout. Volume total : **71 requêtes HTTP** sur 25
domaines (68 réponses en cache et 3 refus 403). Elles comprennent les
`robots.txt`, quelques pages d'inventaire `products.json` pour trouver les
handles, et les 33 pages sources.

### 9.2 Pipeline et prototype

- **Bug du parseur existant** `extractFrameSpecs` : `"Weight: <poids>g ± 10g"`
  donne `frameWeightGrams = 10`. Il est reproductible sur les titres
  AliExpress qui portent une tolérance, et le vérificateur accepterait ce 10.
  **Non corrigé ici** : le prototype ne modifie pas `src/`.
- Le parseur de caméra, appliqué à un texte long, lit `19mm` de l'entraxe
  moteur de la ligne précédente, parce que la normalisation joint les lignes.
- `ICM42688` et `ICM42688P` sont deux valeurs distinctes pour le parseur.
  L'épinglage strict voit donc une ambiguïté sur la HGLRC F722 Lite (titre
  « ICM42688 », specs « ICM42688P »).
- Sonnet : longues durées (jusqu'à 108 s) liées aux nouvelles tentatives de
  sortie structurée. Aucun appel en échec sur 132.
- Format de sortie : un seul `targetVariant` ne suffit pas quand la cible
  correspond à plusieurs variantes. Il faut une liste, et vérifier que la
  valeur est identique sur toutes (3 rejets évitables).

### 9.3 Écarts entre les fiches du catalogue et leurs sources

> **Mise à jour du 2026-10-04 (audit).** Une fois la version de la source
> contrôlée, il ne reste que **2 erreurs de fiche** (gyro du Kakute H7 V1.5,
> hélice max du Master 5 V2) et **2 cas ambigus** (cellules du Kakute,
> Walksnail). Les autres écarts venaient d'une page source d'une autre version
> ou d'un autre produit. Détail : `catalog-source-discrepancies-audit-2026-10-04.md`.

| Fiche | Catalogue | Source |
|---|---|---|
| `holybro-kakute-h7-v1-5-h743` | gyro MPU6000, 2–8S | **ICM-42688-P** pour la V1.5, « 3S - 8S » (holybro.com) |
| `rushfpv-rush-tank-solo-1-6w` | 1600 mW | « 25-1000mW » et « PIT/25/400/800/MAX mW » (rushfpv.net) |
| `walksnail-avatar-hd-mini-vtx-v3` | 500 mW | 500 mW n'est dit que du *Nano Kit V3* (pyrodrone.com) |
| `hglrc-hammer-mini-mmcx` | MMCX | aucune variante MMCX sur la page fabricant |
| `iflight-xing2-2207-1750kv` | 1750KV | variante absente de la page iFlight (1855/2755KV seulement) |
| `axisflying-manta-5-se-v2-squashed-x` | stack 20x20 + 30.5x30.5, 155 g | « Stack mounting: 30.5mm », aucun poids de frame |
| `speedybee-master-5-v2` | hélice max 5" | « 5-5.1 inch » |
| `axisflying-ae2207-v2-1960kv`, `hdzero-race-v3` | arbre 5 mm ; 200 mW, U.FL | non énoncés sur la page source utilisée |

Le Kakute H7 et le Tank Solo touchent des champs affichés. Ils méritent une
vérification humaine, indépendamment de ce prototype.

### 9.4 Mes propres erreurs de vérité terrain

J'ai corrigé deux points de la vérité terrain après le premier passage,
détaillés au §3 : la taille d'hélice 5,1 de F1/F2 et la puissance de V6. Dans
les deux cas, les modèles avaient raison contre ma lecture. C'est aussi ce que
prévoyait le rapport de conception : chaque écart révèle une erreur de fiche,
de vérité terrain ou de vérificateur.

---

## 10. Recommandations

1. **Modèle : Opus 5.5.**
   - Même coût que Sonnet 5 sur ce jeu, 3 à 5 × plus rapide.
   - 0 valeur fausse proposée en deux passages (Sonnet : 3).
   - Moins de nouvelles tentatives de schéma.
   - Puisque le vérificateur ne rattrape pas les erreurs d'attribution (§6),
     la qualité de jugement du modèle compte pour la sûreté, pas seulement
     pour le rappel.
   - Réserve : 147 champs × 2 passages est un petit échantillon ; à remesurer
     sur ~100 composants.
2. **Avant d'élargir le jeu**, écrire les parseurs de citation par champ
   (§5), avec des tests issus des citations réelles de `results/`. C'est le
   principal levier de rappel : de ~51 % à ~90 % estimé.
3. Corriger le parseur de poids (`± 10g`) dans `src/`, avec un test.
4. Passer `targetVariant` en liste. Pour Shopify, faire de la variante
   structurée la source de vérité des axes de variante.
5. Ajouter les garde-fous du §6 (pages invalides, citations de plage, double
   extraction, deux sources) **avant** toute publication automatique.
6. Faire vérifier par un humain le Kakute H7 et le Tank Solo (§9.3).
