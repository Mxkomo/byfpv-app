# Pipeline de densification — second jeu tenu à l'écart (55 composants)

Mesure du 2026-10-04, suite de `densification-extraction-eval-100-2026-10-04.md`.

Le jeu de 69 sources (`ext69`) a servi à corriger les parseurs et les
garde-fous (points 2 et 3). Il ne compte donc plus comme hors échantillon. Ce
document mesure le pipeline sur un **nouveau jeu jamais vu**.

---

## 1. Protocole

- **67 sources jamais vues, 55 composants.**
  - Répartition : antennes 12 sources, moteurs 15, VTX 6, frames 15, FC 8,
    ESC 11.
  - **11 composants multi-sources** (2 ou 3 pages), pour tester la règle de
    concordance.
- Sources :
  - **NewBeeDrone**, revendeur Shopify jamais utilisé : 34 pages ;
  - pages fabricant HTML : TBS, GEPRC, Axisflying, iFlight ;
  - boutiques Shopify fabricant : HGLRC, Holybro, Diatone, CaddxFPV ;
  - Pyrodrone et RaceDayQuads.
- Trois composants du catalogue figurent dans le jeu :
  - `speedybee-mario-5` ;
  - `t-motor-velox-v2306-v3-1950kv` ;
  - `tbs-unify-pro32-dp`.

  S'y ajoute une nouvelle source du Walksnail Mini VTX V3.
- **Vérité terrain écrite à la main avant tout appel modèle.** Code,
  parseurs, garde-fous et prompt sont **gelés au commit `25f0137`**. Seul le
  script de notation a changé, pour lire le champ `evalSet`.
- Opus 5.5, 2 passages, vérificateur complet : parseurs de citation, puis
  épinglage de variante, puis les 7 garde-fous d'attribution.

**Correction de la vérité terrain après le passage.**
- À la lecture des pages, j'avais filtré les lignes de plus de 220 caractères
  et manqué deux faits que le modèle a trouvés :
  - « Featuring a robust 5 mm hardened steel shaft » (H24) ;
  - « As a 3.5-inch propeller drone » (H58).
- Pour ne pas corriger seulement là où le modèle me contredisait, j'ai relu
  **toutes** les lignes longues des 67 pages. Aucune autre omission.
- Ces deux corrections changent le compte des valeurs fausses acceptées de 3
  à 1 par passage.

## 2. Résultats

| Mode | Passage | Rappel | Fausses acceptées | Précision | null corrects |
|---|---|---:|---:|---:|---:|
| Modèle seul | 1 | 237/239 (99,2 %) | 12 proposées | 95,2 % | 69/81 |
| Modèle seul | 2 | 234/239 (97,9 %) | 14 proposées | 94,4 % | 68/81 |
| Strict (parseurs + variantes) | 1 | 199/239 (83,3 %) | 2 | 99,0 % | 79/81 |
| Strict | 2 | 196/239 (82,0 %) | 2 | 99,0 % | 79/81 |
| **Avec garde-fous** | 1 | **197/239 (82,4 %)** | **1** | **99,5 %** | 80/81 |
| **Avec garde-fous** | 2 | **194/239 (81,2 %)** | **1** | **99,5 %** | 80/81 |

Pour comparer, sur les jeux déjà vus (en échantillon) :
- origine : 94–95 % de rappel, 0 valeur fausse ;
- ext69 : 86–87 %, 0 valeur fausse.

**Coût** (prix catalogue, cache froid) : **0,022 $ et 4,9 s par page**,
437 tokens de sortie dont 156 de réflexion.

### 2.1 La valeur fausse acceptée (les deux passages)

| Source | Champ | Valeur | Citation | Pourquoi c'est faux |
|---|---|---|---|---|
| H37 iFlight Nazgul XL10 V6 (NewBeeDrone) | `frameFormat` | `true-x` | `Popular True-X configuration` | La même page dit aussi « Deadcat Design » et « The deadcat configuration of the frame… ». Elle se contredit. La règle de conflit ne surveille pas `frameFormat`, qui n'est pas un champ de compatibilité. |

**Les valeurs fausses proposées et rattrapées** : 11 à 13 par passage.
- Par les parseurs :
  - bandes 1,2 / 3,3 / 4,9 GHz hors vocabulaire ;
  - « up to 8S » lu comme une plage ;
  - « *1 » lu comme ESC simple ;
  - « 100A×4 » lu comme 4in1 ;
  - un poids pris dans une version DC ;
  - « 85A » sur une page TBS qui dit aussi « 70A burst ».
- Par les garde-fous : par exemple « 2S-6S » contredit par « 4S-6S » sur la
  liste d'envoi (conflit).

### 2.2 Concordance de deux sources (11 composants multi-sources)

Sur les champs de compatibilité, avec 87 valeurs attendues :

| Statut | Nombre |
|---|---:|
| proved-manufacturer | 34 |
| proved-2-sources | 3 |
| proved-1 | 45 |
| conflict | 0 |
| missing | 30 |

| Politique | Champs publiables | Faux | Composants entièrement publiables (sur 44 avec champs de compatibilité) |
|---|---:|---:|---:|
| fabricant ou 2 sources | 37 | **0** | 13 |
| 2 sources indépendantes | 3 | **0** | 1 |

Ce que montrent les composants multi-sources :
- Les pages fabricant TBS et GEPRC prouvent seules, et concordent avec
  NewBeeDrone.
- Pour le Foxeer Micro Lollipop, Pyrodrone et RaceDayQuads donnent deux
  sources indépendantes : leurs lignes citées diffèrent.
- **Mario 5 : le conflit a été évité par chance.**
  - NewBeeDrone écrit « Camera Compatibility: 19mm/20 », RDQ « Camera Size
    Supported: 20mm ».
  - Le parseur ne relit pas « 19mm/20 » (pas de « mm » après le 20). Seul
    `[20]` passe, et le champ reste en `proved-1`.
  - Un parseur plus habile aurait produit un `conflict`, ce qui est le bon
    résultat.
- La règle « deux sources » seule est **trop restrictive** : 1 composant sur
  44 serait publiable. Le rapport de conception le prévoyait. La politique
  « fabricant ou 2 sources » est la bonne base, avec l'échantillonnage humain.

### 2.3 Rappel : ce qui manque encore (passage 1)

Sur 42 valeurs manquées :

| Cause | Nombre | Exemples de citations |
|---|---:|---|
| Parseur, forme non relue | 19 | `Weight: <poids>±5g` (tolérance collée), `Stator Diameter: <d>mm`, `Peak Current: : 70A x 4` (double deux-points), `Continuous current: 100A×4`, `16–19mm`, `DC Frame Structure` |
| Parseur, relu autrement | 7 | `Continuous /Burst Current: 80A/ 145A` (deux champs sur une ligne), `Wheelbase：174.24mm` (deux décimales), `Camera Compatibility: 19mm/20` |
| Axe de variante ambigu | 10 | antennes Foxeer (liste de gamme « RHCP/LHCP », « SMA/…/UFL » sur la page), KV en listes de gamme |
| Garde-fou « autre objet » | 2 | **faux positifs** : la ligne Shopify « Option Size: SMA 80mm » vient après « Includes » et passe pour du contenu de boîte |
| Variante relue autrement | 1 | la variante Holybro s'écrit « ICM-42688 » et la cible « ICM42688P » |
| Conflit | 1 | Mario 5 : empattements DC et XH sur la même page |
| Modèle null | 2 | |

## 3. Conclusions

- **Zéro valeur fausse n'est toujours pas atteint hors échantillon**, mais on
  s'en rapproche :
  - 1 valeur fausse sur 239 attendues ;
  - elle porte sur un champ qui n'est pas de compatibilité ;
  - la page se contredit elle-même.

  Sur les champs de compatibilité consolidés, rien de faux n'est publiable.
- À chaque nouveau jeu, on trouve encore des formes que les parseurs ne
  relisent pas (19 + 7 ici). C'est une longue traîne. Chaque correction est
  simple et testable, mais il y en aura toujours. Le rappel vérifié se
  stabilise autour de 80–87 % hors échantillon.
- Corrections à faire (non faites, pour ne pas toucher au code mesuré) :
  1. étendre la règle de conflit à tous les champs, dont `frameFormat` ;
  2. exclure les lignes d'options Shopify (`Option …:`) de la règle « autre
     objet » ;
  3. les 9 formes de parseur listées au §2.3, avec un test chacune ;
  4. normaliser `ICM42688` / `ICM42688P`, même puce, dans la comparaison de
     variante.
- Pour la décision de publication, l'unité utile est **le composant**, pas la
  page : 13 composants sur 44 seraient entièrement publiables avec
  « fabricant ou 2 sources ». Les autres passent par la file de revue
  semi-automatique (`review-semi-automatic-design-2026-10-04.md`).

## 4. Constats sur le catalogue (hors périmètre, rien n'est modifié)

- **`tbs-unify-pro32-dp`** : la fiche dit `max_output_power_mw = 3000`. La
  page NewBeeDrone (version « Triumph … NDAA ») dit « 25mW / 100mW / 400mW ».
  Il faut vérifier que la version NDAA est le même produit avant de conclure.
- **`walksnail-avatar-hd-mini-vtx-v3`** : NewBeeDrone écrit lui-même « Up to
  500mW output power » pour le Mini VTX V3, et donne 13,4 g. C'est une source
  de plus pour les 500 mW. Le poids reste en question (voir l'audit).
