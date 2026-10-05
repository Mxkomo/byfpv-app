# Pipeline de densification — parseurs de citation, garde-fous, mesure sur 100 composants

Suite du prototype (`densification-extraction-prototype-2026-10-04.md`),
2026-10-04. Points traités, un commit chacun :

1. le bug du parseur de poids ;
2. l'audit des fiches en désaccord
   (`catalog-source-discrepancies-audit-2026-10-04.md`) ;
3. les parseurs de citation par champ ;
4. les garde-fous d'attribution ;
5. le jeu de 100 composants.

**Aucune écriture** en base ni dans le catalogue.

---

## 1. Résumé

- **Objectif « zéro valeur fausse acceptée » :**
  - **atteint sur les 33 sources d'origine** : 0 sur 2 passages ;
  - **pas atteint sur les 69 sources tenues à l'écart** : **1 puis 2 valeurs
    acceptées à tort** sur 208 valeurs attendues.

  Les deux valeurs ont la même cause : une citation qui parle d'un **autre
  objet de la page** (le « Nano Kit V3 », l'antenne fournie dans la boîte).
  Aucun des six garde-fous ne détecte ce cas. Les deux valeurs sont
  probablement vraies dans les faits, mais la page ne les énonce pas pour la
  cible.
- **Précision (part des valeurs acceptées qui sont justes)**, Opus 5.5,
  vérificateur complet avec garde-fous :
  - 99,4 % et 98,8 % sur le jeu tenu à l'écart ;
  - 100 % sur le jeu d'origine.
- **Rappel** sur le jeu tenu à l'écart : **77 %** avec garde-fous et **83 %**
  sans, contre 98–99 % pour le modèle seul.
- **Les garde-fous font leur travail hors échantillon.** Ils ramènent les
  valeurs fausses acceptées de 4 à 1–2. Par exemple, ils bloquent
  « prop mounting shaft diameter: 5mm » contredit par « Shaft Diameter:
  4.0mm », et « 4-6S » contredit par « 3-6S ». Ils coûtent 6 points de rappel,
  dont une bonne part en faux positifs corrigeables (§4).
- **Coût et temps par page** (prix catalogue, temps réel, cache froid) :
  **0,021 $ et 4,9 s**. Soit ~0,01 $ en Batch.
- **Recommandation** : garder Opus 5.5. Ne pas activer de publication
  automatique tant que la file de revue ne contrôle pas aussi les valeurs dont
  la citation vient d'une ligne « Includes / Package » ou nomme un autre
  produit (§5).

---

## 2. Points 1 à 3

**Bug du poids (point 1).**
- Corrigé dans `extractFrameSpecs`, avec 6 tests. Les tests échouent sans le
  correctif.
- Scan en lecture seule des 202 produits fournisseurs locaux : **aucune fiche
  touchée**. Les 11 poids de frame stockés viennent de structured sources
  saisies à la main, et les 12 frames du cloud (lus sur la page publique du
  Builder) concordent avec la base locale.
- La clé publishable du cloud n'est pas exposée côté client. La base privée du
  cloud n'a donc pas été lue directement.

**Audit des fiches (point 2).** Il reste 2 erreurs de fiche et 2 cas
ambigus. Les 5 autres écarts venaient d'une page source d'une autre version
(voir le document dédié).

**Parseurs de citation (point 3).**
- `src/server/spec-quote-parsing/`, autonome et branché nulle part dans
  l'existant.
- 24 champs, 105 tests issus des citations réelles.
- Une citation qui énonce plusieurs valeurs est « ambiguë », jamais résolue.
- Sur les sorties déjà en cache du jeu d'origine, le rappel strict passe de
  ~50 % à 91–92 % (Opus), sans valeur fausse.

---

## 3. Point 4 : garde-fous d'attribution

`experiments/densification-extraction/attribution-guards.ts`. Six règles
déterministes, à partir de l'identité de la cible (marque, modèle,
configuration, version, clé de variante) :

| Règle | Rejette |
|---|---|
| page invalide | page de login, page vide, page qui ne nomme jamais le modèle |
| contredit la cible | valeur contraire à la clé de variante de la cible (KV, connecteur, gyro…) |
| autre version | citation marquée d'une autre révision (« MPU6000 (V1.3) » pour une V1.5) |
| autre section produit | page multi-produits (lignes « Product Name: » / « Model: ») : citation hors de la section du produit cible |
| sections parallèles | même libellé avec des valeurs différentes (« <version A> Specifications » / « <version B> Specifications ») : citation hors de la section dont le titre correspond le mieux |
| conflit sur la page | une autre ligne libellée du même champ donne une autre valeur, ou une valeur non résolue |

S'y ajoute la résolution de variante Shopify par la clé de la cible, quand le
modèle ne désigne pas une variante unique.

**Rejeu des 21 fausses affirmations** :

| Vérificateur | Acceptées |
|---|---:|
| Sans épinglage de variante | 13 / 21 |
| Strict (rapport de conception) | 7 / 21 |
| **Avec garde-fous** | **0 / 21** |

Ces règles ont été écrites en regardant ces 21 cas. Le jeu tenu à l'écart
(§4) est leur vrai test.

---

## 4. Point 5 : mesure sur 100 composants

### 4.1 Le jeu

- **102 sources, 100 composants, 6 catégories.**
- 69 sources nouvelles (`N*`), tenues à l'écart. Leur vérité terrain a été
  écrite à la main **avant tout appel modèle sur ces pages**, et code, prompt
  et garde-fous ont été **gelés** (commit `dfcd41f`) avant la mesure.
- Répartition des nouvelles sources : antennes 11, moteurs 12, VTX 12,
  frames 11, FC 12, ESC 11.
- Sources : pages Shopify de fabricants (HGLRC, RushFPV, Holybro, Diatone,
  BetaFPV, CaddxFPV).
- **468 champs évalués** : 320 avec une valeur énoncée, 148 où la bonne
  réponse est null.
- Le jeu tenu à l'écart est plus « réel » que le jeu d'origine :
  - **21 pages sur 69 (30 %) ont au plus 170 caractères de texte** (titre et
    variantes ; les specs sont en images) ;
  - tableaux décalés (HGLRC MY 2810) ;
  - espaces parasites (« Mount ing », « 30. 5 ») ;
  - pages qui décrivent un autre produit (Nano Kit V3, carte de
    distribution vendue sur la page d'un ESC).

### 4.2 Résultats (Opus 5.5, 2 passages)

| Jeu | Passage | Rappel brut | Fausses proposées | Rappel strict | Fausses acceptées (strict) | **Rappel avec garde-fous** | **Fausses acceptées** | **Précision** | null corrects |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Origine (33) | 1 | 99,1 % | 0 | 92,0 % | 0 | 94,6 % | **0** | 100 % | 35/35 |
| Origine (33) | 2 | 97,3 % | 0 | 91,1 % | 0 | 93,8 % | **0** | 100 % | 35/35 |
| **Tenu à l'écart (69)** | 1 | 98,6 % | 11 | 83,2 % | 4 | **76,9 %** | **1** | **99,4 %** | 112/113 |
| **Tenu à l'écart (69)** | 2 | 98,1 % | 13 | 82,7 % | 4 | **76,9 %** | **2** | **98,8 %** | 111/113 |

Le rappel avec garde-fous dépasse le rappel strict sur le jeu d'origine, à
cause de la résolution de variante par la clé de la cible.

### 4.3 Les valeurs fausses, une par une (jeu tenu à l'écart)

**Proposées par le modèle et rattrapées.** 9 à 11 par passage :
- 4900 sur l'antenne 4.9G, hors vocabulaire ;
- « positive X structure » pris pour true-x ;
- « 5" » lu dans le seul titre d'un frame ;
- « H743 12S » lu comme une plage de cellules ;
- « Battery support: 4S » lu comme 4–4S ;
- « Video format: PAL/NTSC » lu comme analog ;
- arbre de 5 mm contredit sur la même page, rattrapé par le **conflit** ;
- « 4-6S » contredit par « 3-6S », rattrapé par le **conflit** ;
- page vide, rattrapée par **page invalide**.

**Acceptées malgré tout :**

| Source | Valeur | Citation | Pourquoi c'est faux |
|---|---|---|---|
| N54 Walksnail Mini VTX V3 (2 passages) | 500 mW | `500mw power output` | La phrase porte sur le « Avatar HD **Nano Kit V3** ». Discutable : ce kit embarque probablement ce module. |
| N45 RushFPV Tank Ultimate Mini II (passage 2) | MMCX | `1 x MMCX Dipole Antenna` | C'est le connecteur de l'antenne fournie. La page n'énonce pas celui du VTX (il est très probablement MMCX). |

Les deux sont des **déductions plausibles à partir d'un autre objet de la
page**. C'est exactement la classe d'erreur à couvrir ensuite (§5).

### 4.4 Ce que les garde-fous coûtent (jeu tenu à l'écart, passage 1)

Sur 48 valeurs manquées avec garde-fous :

| Cause | Nombre | Commentaire |
|---|---:|---|
| Le parseur ne relit pas la citation | 17 | Nouvelles formes vues hors échantillon (liste ci-dessous) |
| Page jugée invalide | 8 | **Faux positifs** : 5 pages Shopify ne contiennent que leur titre (< 60 caractères). Ce sont de vraies pages produit. |
| Axe de variante ambigu | 6 | VTX : « MMCX to SMA » dans le colis rend le connecteur ambigu. Conservateur, voulu. |
| Valeur relue différemment | 5 | Défauts de parseur (ci-dessous) |
| Conflit sur la page | 4 | 2 justes (tableau comparatif d'autres VTX, carte de distribution), 2 faux positifs (« Shaft length: 3mm » pris pour un diamètre ; plage de cellules) |
| Modèle null, citation ambiguë, sections | 8 | Dont le Roma F5 V2 : deux sections de titres équivalents, donc refus. Conservateur. |

**Défauts de parseur apparus hors échantillon** (non corrigés : le jeu tenu
à l'écart devait mesurer le code gelé) :

- `PIT/25/400/800/1.6W` : l'unité « W » finale est appliquée à toute la
  liste ;
- `30.5mm*30.5mm*M3/20mm*20mm*M3` : le `*M3` casse le motif ;
- `Motor Mounting:12mm（M2）/16mm(M3)` : 12 mm n'est pas dans la liste des
  tailles carrées connues ;
- `Camera Spacing: 19/20mm` ;
- `30. 5 x 30.5` : espace parasite dans le nombre ;
- `Shaft length: 3mm`, lu par la règle de conflit comme un diamètre d'arbre.

### 4.5 Coût et temps

| | Par page | Durée moyenne | Sortie moyenne (dont réflexion) |
|---|---:|---:|---:|
| Opus 5.5, passage 1 (cache froid) | 0,021 $ | 4,9 s | 458 (188) tokens |
| Opus 5.5, passage 2 | 0,010 $ | 5,2 s | 460 (187) tokens |

Le passage 2 est moins cher seulement parce qu'il relit le cache de prompt
laissé par le passage 1. En Batch, il faut compter **~0,01 $ par page**, donc
**~25 $ pour 1 000 composants** à 2,5 pages chacun.

### 4.6 Erreurs rencontrées pendant la collecte

- **403** sur flywoo.net et brotherhobbystore.com, dès `products.json` ou
  `robots.txt`. Les deux hôtes sont bloqués et n'ont plus été contactés.
- **404 sur `products.json`** pour emaxmodel.com, runcam.com, happymodel.cn
  et mepsking.com.
- La clé publishable du cloud n'est pas exposée côté client.
- **Pages vides** (specs en images) : les 4 frames RushFPV, 8 FC (HGLRC,
  Diatone, RushFPV), le Tank III, et des produits RushFPV vendus sans
  description. 21 sur 69 en tout (≤ 170 caractères).

---

## 5. Recommandations

1. **Modèle : Opus 5.5.** Il est confirmé sur 100 composants :
   - 98–99 % de rappel brut ;
   - les valeurs fausses qu'il propose sont presque toutes des déductions
     (« 6S » lu comme une plage, « PAL/NTSC » lu comme analog), rattrapées
     par le vérificateur.
2. **Nouveau garde-fou à écrire** : rejeter une citation dont la ligne nomme
   un autre produit que la cible (« Nano Kit », « Pro version »), ou qui vient
   d'une ligne de contenu de boîte (« 1 x … », « Includes », « Package »).
   Il aurait bloqué les 3 valeurs acceptées à tort. **À valider sur un
   nouveau jeu tenu à l'écart**, pas sur celui-ci.
3. Corriger les faux positifs des garde-fous :
   - une page Shopify dont le titre nomme la cible est valide même courte ;
   - la règle de conflit ne doit lire que des libellés propres au champ
     (« shaft diameter », pas « shaft length »).
4. Corriger les 6 défauts de parseur du §4.4, avec un test chacun.
5. **Pas de publication automatique tant que** :
   - les points 2 à 4 ne sont pas faits ;
   - la règle « deux sources concordantes » n'est pas en place. Elle aurait
     aussi arrêté N54, puisque Caddx et Pyrodrone reprennent la même phrase
     sur le Nano Kit : la concordance prouve la transcription, pas la vérité.

     **Gardez donc l'échantillonnage humain.**
6. Les pages sans texte (30 % du jeu tenu à l'écart) imposent une seconde
   source pour la moitié des produits RushFPV, Diatone et HGLRC FC.
