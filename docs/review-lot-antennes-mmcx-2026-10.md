# Premier vrai lot de revue — antennes MMCX (2026-10-06)

**En local uniquement, sans publication.** Premier lot de production de la
revue semi-automatique : 45 antennes vidéo absentes du catalogue, MMCX
d'abord. C'est le connecteur qui manque le plus face aux VTX : le catalogue
ne compte que 8 antennes MMCX réelles.

## Construction

1. **Découverte** (`discover-antennas.ts --lot antennes-mmcx-2026-10`) : flux
   produits Shopify publics (`/products.json`), lus avec le collecteur poli
   (robots.txt, 10 s par hôte, cache ; les hôtes qui nous ont refusés ne sont
   pas recontactés).
   - Magasins de marque : RushFPV, HGLRC, Diatone, BETAFPV.
   - Revendeurs : NewBeeDrone, RaceDayQuads, Pyrodrone.
   - Foxeer, TrueRC et Axisflying n'exposent pas de flux.
   - Filtre : antennes vidéo uniquement (bande lue entre 4,8 et 6,2 GHz ;
     récepteurs, GPS, câbles, kits et combos exclus).
   - **Cible** = une page produit × un couple (connecteur, polarisation) lu dans
     les **titres de variantes structurés**, ou dans le titre du produit
     quand il n'a qu'un connecteur. La clé de variante de la fiche vient donc
     des données du magasin, jamais d'un choix à la main.
   - Exclues :
     - 8 cibles déjà au catalogue : même marque, mêmes mots de famille, même
       connecteur, pas d'autre polarisation. Par exemple Foxeer Lollipop V4
       MMCX RHCP ≈ « Lollipop 4 V4 MMCX RHCP » ;
     - 8 doublons d'un autre magasin ;
     - les pages déjà utilisées par l'évaluation ou les pilotes.
   - Résultat : 183 cibles, dont 32 MMCX. Le lot garde les **32 MMCX** (pages de
     marque d'abord), complétées par **13 autres** pages de marque (SMA,
     RP-SMA, U.FL, dont deux antennes 4,9 GHz).
2. **Extraction** (`extract-lot.ts`) : Opus 5.5, prompt `extract-v3` (bande en
   plage MHz). 45 appels, 0,91 $, aucune erreur. Sorties dans
   `results/raw/opus@extract-v3/L001…L045`.
3. **Import** (`import-review-candidates.ts --batch lot-antennes-mmcx-2026-10
   --lot antennes-mmcx-2026-10 --raw-tag extract-v3 --apply`). Il enregistre
   le texte de chaque page **et ses titres de variantes structurés**, ce qui
   permet la décision « variante de la fiche ».

## Ce qui attend la revue

| | Champs |
|---|---:|
| Prouvés | 85 |
| Candidats rejetés par le pipeline | 45 |
| Manquants | 5 |

Les 45 candidats, par la règle qui s'appliquera :
- **retenables** (case de confirmation ; la ligne de la citation n'énonce
  qu'une valeur) : 17 connecteurs, 5 polarisations, 8 bandes ;
- **« Retenir … (variante de la fiche) »**, calculé depuis les variantes
  structurées : 4 polarisations ;
- **non retenables**, donc « Inconnu » :
  - 9 bandes TrueRC. Leur page écrit « Bandwidth: 5.5**Hz**-6.1GHz » (coquille
    du site) : le parseur ne lit que 6100, et la plage 5500-6100 n'est pas
    écrite telle quelle ;
  - 2 bandes citées par une ligne qui en liste plusieurs.

Estimation du modèle recalibré (§7.4) : **~23 s par fiche, ~17 min** pour le
lot.

Points d'attention :
- **GEPRC Peano** : la page Pyrodrone « 90 Degree » (L005, L006) et la page
  NewBeeDrone générique (L007, L008) sont peut-être le même produit. Je ne les
  ai pas fusionnées. Rejeter avec le motif « doublon » si c'est le cas.
- **TrueRC Core** : 85 mm / 125 mm, droit / 90° et alimentation latérale sont
  vendus comme des produits distincts. Ce sont des fiches distinctes.
- Deux pages de revendeur portent le nom d'un autre fabricant dans la marque
  vendue (Maple Wireless, Flyfish RC) : vérifier la marque de la fiche.

## Déroulé

Comme au pilote antennes, sur
http://localhost:3000/review/candidates?batch=lot-antennes-mmcx-2026-10 :
- Valider ;
- Retenir un candidat (case de confirmation) ;
- Retenir … (variante de la fiche) ;
- Corriger, seulement depuis une ligne de source que le programme relit ;
- **Inconnu (touche I)** ;
- Non applicable ;
- le rejet demande un motif.

## Après la revue : contrôle par échantillon

```bash
node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/pilot-report.ts --batch lot-antennes-mmcx-2026-10   # temps et décisions (pas de vérité terrain pour un vrai lot)
node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/audit-lot-sample.ts --batch lot-antennes-mmcx-2026-10 --size 25 --seed 2026
```

`audit-lot-sample.ts` tire un échantillon reproductible (graine fixe) : la
moitié parmi les décisions prises à la main (corrections, candidats retenus,
variante de la fiche, « Inconnu » sur un champ qui avait un candidat), le
reste parmi les valeurs prouvées validées. Pour chaque décision, il affiche la
preuve dans sa ligne, les titres de variantes, ce que le pipeline proposait et
toutes les lignes des sources qui énoncent le champ. Je relirai chaque cas
contre la source enregistrée et je rendrai le taux d'erreur par type de
décision.

## Correctif pendant la revue (2026-10-06) : « Bandwidth: 500 MHz (5.55 – 6.05 GHz) »

La page BETAFPV Pagoda 2 (L033, L034) écrit la bande avec sa largeur. Le
garde-fou « plusieurs valeurs sur la ligne » voyait aussi « 500 MHz » et
refusait la plage. Le parseur reconnaît maintenant ce seul cas : une largeur
écrite à côté de la plage qu'elle couvre, dans un ordre ou dans l'autre, avec
ou sans parenthèses. Si la largeur égale max − min (tolérance 1 %), la plage
est la valeur. Si elle ne correspond pas, la ligne reste refusée. Une largeur
seule sous 1 GHz (« Bandwidth: 500 MHz ») n'est plus lue comme une bande, et
une fréquence centrale ne l'est toujours pas.

Réévaluation du lot (`import-review-candidates.ts … --apply --reevaluate`) :
seules les colonnes du pipeline sont recalculées. Une empreinte des décisions,
des statuts de fiche et du journal, identique avant et après, montre que rien
d'autre n'a bougé ; une sauvegarde a été prise avant.

- **2 fiches, 2 champs** : bande des Pagoda 2 RP-SMA (L033) et SMA (L034),
  « refusé » → « prouvé — fabricant » 5550–6050 MHz.
- Aucun autre champ ne change : les 9 bandes TrueRC « 5.5Hz-6.1GHz » restent
  refusées.
- Le lot compte maintenant 87 champs prouvés (85 avant) et 43 candidats (45).
- Rejeu des pilotes : 29/29, aucune erreur acceptée. Évaluation des antennes
  inchangée (bande 24/26, 0 valeur fausse acceptée).

## Polarisation : une fiche par variante ? (vérification du 2026-10-06, rien modifié)

`polarization-audit.ts --batch lot-antennes-mmcx-2026-10` (lecture seule) :

- **25 fiches** ont une source qui cite plusieurs polarisations. **Toutes les
  25 représentent déjà une seule polarisation** : `discover-antennas.ts` crée
  une cible par couple (connecteur, polarisation) lu dans les titres de
  variantes structurés.
  - **17 fiches**, clé tirée de variantes structurées qui offrent les deux
    polarisations, une fiche chacune : Diatone Mamba Ultras L035–L038, Foxeer
    Lollipop V4 L004 (seule la LHCP, la RHCP est au catalogue), GEPRC Peano
    L007/L008, HGLRC Hammer Dual L039/L040, Lumenier AXII 2 L009 (LHCP seule,
    même raison), RushFPV Cherry2 Y-Type L001/L002/L044/L045, XILO AXII
    L030/L031.
  - **4 fiches**, clé tirée d'une variante structurée unique : la page vend
    une seule polarisation (RushFPV Cherry MMCX-J/JW, L011–L014). Le texte dit
    « Polarization: LHCP or RHCP » pour la gamme.
  - **4 fiches**, clé tirée du titre du produit (variante « Default Title » ou
    couleurs), même cas d'une page par polarisation : GEPRC Peano 90° L005/L006,
    TrueRC Blaze L018/L019, Cherry RPSMA L043.
- **0 fiche sans polarisation** alors que sa source en cite plusieurs.
- **0 pack mixte** (une RHCP + une LHCP annoncées comme telles), ni dans ce
  lot, ni dans les 7 flux produits lus (Peano « 2 Pcs. » = 2 × LHCP ou
  2 × RHCP ; Pagoda 2 « set of 2 » = 2 × RHCP).

Proposition, à confirmer avant toute modification :
1. **Lot** : aucune fiche à scinder. Vos décisions restent telles quelles.
2. **Import futur** (`discover-antennas.ts`) : il scinde déjà par
   polarisation quand les variantes ou le titre la donnent. Sur les 7 flux,
   **un seul produit** passerait entre les mailles : polarisation absente des
   variantes et du titre, mais citée deux fois dans le texte (RushFPV 3.3G,
   déjà écarté par le filtre de bande vidéo). Garde-fou proposé : ne pas créer
   de fiche sans polarisation quand la source en cite plusieurs et que les
   données structurées ne tranchent pas (cible signalée, pas importée). Test
   unitaire sur une fonction extraite de la découverte.
3. **Pack mixte** : valeur `rhcp+lhcp`, affichée « RHCP + LHCP (pack) ». Elle
   n'est créée qu'à la découverte, et seulement quand la page décrit
   explicitement une antenne de chaque (« 1x RHCP + 1x LHCP », « one RHCP and
   one LHCP »). Le parseur ne la lit jamais d'une simple liste « RHCP/LHCP ».
   Elle s'ajoute au vocabulaire de la revue et de l'extraction ; au catalogue,
   la polarisation est un texte libre que le moteur de compatibilité n'utilise
   pas.

## Polarisation non détectée : diagnostic par fiche (2026-10-06)

Fiches dont la polarisation n'est pas prouvée, classées selon les trois cas :

- **Cas 1, la source ne la mentionne pas** : « Inconnu » est la bonne décision.
  - **L010** Maple Wireless : seulement fréquence et connecteurs.
  - **L029** TrueRC D-POLE : « dipole design », sans polarisation écrite, et le
    gain est en dBic.
  - **L041** Cherry2 4.9G : titre et option seulement.
  - **L042** « Circular Polar » : circulaire, sans le sens (RHCP ou LHCP).

  Sur ces 4 fiches, l'écran ne propose ni « Corriger » ni la variante : c'est
  voulu.
- **Cas 2, la polarisation est dans le titre du produit Shopify mais la
  décision « variante de la fiche » n'était pas proposée** : L005, L006, L018,
  L019, L043. Leurs variantes structurées ne portent pas de polarisation
  (« Default Title » ou couleurs), et la décision ne lisait que les titres de
  variantes.
  - **Corrigé** : quand aucune variante ne porte le champ, la décision lit le
    titre du produit (JSON produit), seulement s'il énonce une seule valeur et
    qu'elle égale la clé de la fiche. Les titres de variantes restent
    prioritaires quand ils portent le champ.
  - Restent refusés : un titre à deux polarisations (« LHCP/RHCP »), un titre
    sans polarisation, un titre contraire à la clé, une page HTML.
  - « Retenir le candidat » (avec la case) marchait déjà sur ces fiches.
    « Corriger » par le titre reste refusé par le garde-fou d'axe de variante,
    parce que la page écrit aussi « Polarization: LHCP or RHCP » pour la gamme.
- **Cas 3, forme que le parseur ne relit pas** : aucune dans le lot. Les lignes
  non lues sont :
  - « circular polarization » sans le sens ;
  - « Choose Polarization » ;
  - « Clear indication of polarization direction » ;
  - « Polarization : Vertical » de la Pagoda 2, qui écrit RHCP ailleurs.

Rejeu des pilotes : 29/29, aucune erreur acceptée. Réévaluation `--reevaluate` :
0 champ modifié (le correctif touche la décision de revue, pas ce que le
pipeline prouve) ; empreinte des décisions, statuts et journal identique.

## « Valeur sans source » (2026-10-06)

Option de dernier recours, sur un **champ manquant** seulement :
- **Saisie** : valeur, plus une justification obligatoire (10 caractères au
  moins). Le vocabulaire du champ est contrôlé.
- **Enregistrement** : décision `unsourced`, distincte de « Validé » et de
  « Corrigé ». La justification a sa propre colonne (migration
  `20261006130000`), et le journal garde `provenance: "unsourced"`.
- **Affichage** : badge « Sans source (non vérifiée) » sur la fiche.
- **Compteur par lot** : sur la page des lots ; liste à auditer et à
  remplacer avec `unsourced-values.ts [--batch …]`.
- **Contrôle par échantillon** : `audit-lot-sample.ts` y met toujours toutes
  les valeurs sans source.
- **Refusée** sur un champ prouvé ou qui a un candidat, et sans justification.

Rejeu des pilotes : 33/33. Aucune erreur ne devient une valeur prouvée ; la
valeur de l'image de la Hamo, avec sa justification, est enregistrée comme
« non sourcée ». Vérifié au navigateur par de vrais clics.

**Pas encore fait (point 3)** : sur le site, signaler ces valeurs comme non
vérifiées et les donner au moteur de compatibilité comme manquantes. Aucune
publication ne relie encore la revue au catalogue. Le contrat est posé côté
revue (`review-candidate-provenance.ts` : provenance `proved` / `confirmed` /
`unsourced`, et `compatibilityValue` qui renvoie `null` pour une valeur sans
source). Le côté catalogue est à décider.

## L020 (TrueRC Core 85 mm 90° RHCP) : source ajoutée non reconnue (2026-10-06)

Deux sources ajoutées par URL, téléchargées et enregistrées (HTTP 200) :
- `ajout-2` wrekd.com : même coquille « Bandwidth: 5.5Hz-6.1GHz » que la page
  d'origine (texte du fabricant recopié). Elle ne peut pas servir.
- `ajout-1` studiosport.fr : texte **corrompu à l'enregistrement**,
  « Bande Passante / 5.5 � 6.1 GHz ». Trois causes, corrigées :
  1. **Encodage** : la page est en ISO-8859-1 (en-tête et `<meta>`) et le
     téléchargement décodait tout en UTF-8. `decode-body.ts` lit maintenant le
     charset déclaré, pour l'outil de revue et pour le collecteur.
  2. **Séparateur français** : « 5.5 à 6.1 GHz » est une plage ; le parseur ne
     connaissait que « - », « ~ » et « to ». « Hz » n'est toujours jamais lu
     comme « GHz » (tests sur « 5.5Hz-6.1GHz »).
  3. **Saut de ligne du source HTML** : le libellé et la valeur sont deux
     `<span>` de la même ligne de liste. Seules les balises de bloc font
     maintenant des lignes, comme dans un navigateur. Sur l'évaluation,
     14 textes sur 169 changent et les scores restent strictement identiques
     (0 valeur fausse acceptée).

  Le texte d'`ajout-1` a été retéléchargé (`refetch-source.ts`, refusé si une
  décision cite la source) : « Bande Passante 5.5 à 6.1 GHz ».

**Reste bloquant** : la correction depuis cette ligne est refusée par le
garde-fou « page invalide (ne nomme pas la cible) ». Le modèle de la fiche est
le titre complet du revendeur, « Core 5.8GHz 85mm MMCX 90° Antenna - Grey -
RHCP », dont la page française n'écrit pas tous les mots (« Antenne Core 5.8
MMCX90 85mm »). Avec un modèle court (« Core 5.8 85mm »), la correction passe,
vérifiée par le parseur. Décision à prendre (voir le compte rendu).

## Modèles courts et écriture des nombres (2026-10-06)

- **Modèle d'une fiche = identité du produit**, pas le titre de la boutique
  (`short-model.ts`, utilisé par `discover-antennas.ts` pour les prochains
  lots) : on garde la marque, la famille, la génération, la longueur, l'angle
  et l'alimentation, ainsi que « MMCX-J » (droit) et « MMCX-JW » (coudé), qui
  distinguent deux produits. Le connecteur et la polarisation sortent du
  modèle, puisqu'ils sont dans la clé de variante, et le garde-fou continue de
  les vérifier. Exemple : « Core 5.8GHz 85mm MMCX 90° Antenna - Grey - RHCP »
  → « Core 5.8GHz 85mm 90° ». Les 45 fiches du lot sont raccourcies, dans la
  base et dans le fichier du lot, sans toucher aux décisions : empreinte
  identique, `--reevaluate` donne 0 champ modifié.
- **Normalisation de l'écriture des nombres et des unités**, pour nommer la
  cible seulement (« la page nomme-t-elle la cible ? ») :
  - « 5.8 GHz » = « 5.8G » = « 5G8 » = « 5.8GHz », et un décimal nu « 5.8 »
    vaut « 5.8GHz » ;
  - « 85 mm » = « 85mm » ;
  - « 90° » = « 90 deg » = « 90 degree ».

  Un entier nu ne vaut jamais un nombre avec unité. Avant, « 90° » était
  satisfait par le prix « 16,90 € » de la page studiosport ; il l'est
  maintenant par « connecteur MMCX à 90° ». Évaluation strictement identique
  (0 valeur fausse acceptée), rejeu des pilotes 33/33.
- **Fiches qui restent bloquées par ce garde-fou : aucune.** Les 47 sources
  enregistrées du lot nomment leur cible, et la correction de la bande de
  L020 depuis studiosport.fr passe : 5500–6100, citation vérifiée.

**À faire à la publication revue → catalogue** (décision du 2026-10-06) :
définir le format des noms affichés du catalogue. Les fiches affichent encore
le titre de la boutique (`target_label`), alors que le modèle est déjà court.

## Ajout de source par URL : plantage de l'écran (2026-10-06)

- **Cause du plantage** : l'outil de téléchargement était gardé en mémoire
  d'un rechargement à chaud à l'autre (pour respecter le délai par site).
  Après la modification du jour (décodage du charset), le serveur de dev
  utilisait encore l'ancienne version. Ses erreurs n'étaient plus reconnues
  par `instanceof` et remontaient en erreur d'exécution.
  - Corrigé : seul l'état (robots.txt, délais, sites qui ont refusé) reste en
    mémoire ; le code est reconstruit à chaque appel.
  - Les erreurs de téléchargement sont reconnues par leur nom et leur code ;
    toute autre erreur pendant un téléchargement devient une erreur de
    téléchargement.
  - Chaque cas a son message clair dans le formulaire, l'URL restant saisie :
    pas de texte, réponse vide, 403/429, robots.txt, délai dépassé, réseau,
    erreur HTTP, URL invalide, corps illisible. Un test par cas.
- **Diagnostic de drone-fpv-racer.com** (page Core 5.8 MMCX90 125 mm LHCP) :
  - **ni JavaScript, ni page d'erreur : un blocage silencieux** ;
  - robots.txt autorise la page, mais le site, derrière Cloudflare, répond
    **HTTP 200 avec un corps vide** (0 caractère : pas de HTML, pas de
    `<title>`) à notre robot identifié ;
  - aucun rendu JavaScript n'y changerait rien, et se faire passer pour un
    navigateur est exclu ;
  - message : « Le site a répondu sans aucun contenu : il filtre probablement
    les robots… ».
- **« Retenir » n'est plus proposé** quand le serveur le refuserait de toute
  façon (coquille « 5.5Hz », ligne à plusieurs valeurs, hors vocabulaire). La
  raison s'affiche avec les deux voies : source par URL ou « Inconnu ».
- Vérifié au navigateur par de vrais clics, sur une copie jetable du lot.
  Rejeu des pilotes 33/33 ; suite complète des tests verte.

## Erratum documenté TrueRC « 5.5Hz-6.1GHz » (2026-10-07)

- **Table versionnée** `src/server/spec-quote-verification/errata.ts`. Une
  entrée = la chaîne exacte, la marque, le champ, l'écriture corrigée, la
  valeur et la preuve (URL + citation d'une source qui écrit la bonne
  valeur). Entrée 1 : TrueRC, « 5.5Hz-6.1GHz » → 5500–6100 MHz ; preuve
  studiosport.fr, « Bande Passante 5.5 à 6.1 GHz » (source ajoutée sur L020).
  Un test vérifie que l'écriture corrigée et la citation de preuve se relisent
  toutes deux à la valeur de l'entrée.
- **Application stricte** : chaîne exacte (casse et espaces compris), marque de
  la fiche et champ, jamais par analogie. « 5.5Hz » chez une autre marque,
  « 5.5 Hz-6.1GHz », « 5.5hz-6.1ghz » ou « 5.5Hz-6.0GHz » ne sont pas
  corrigés (tests).
- **Côté revue seulement** : le vérificateur du pipeline n'utilise pas les
  erratums. Une valeur retenue ou corrigée à travers un erratum garde son
  identifiant (colonne `erratum_id`, migration `20261007120000`) et sa preuve,
  dans la fiche et dans l'historique, avec la provenance `erratum`
  (`review-candidate-provenance.ts`). Elle reste utilisable par le moteur de
  compatibilité : la preuve tient lieu de source.
- Évaluation inchangée ; rejeu des pilotes 33/33 ; réévaluation du lot :
  0 champ du pipeline modifié, décisions identiques.
- **Bandes TrueRC du lot** : 7 deviennent retenables.
  - L023 (en cours) et L024–L028 (en attente) ;
  - L020, que vous aviez rejetée, après réouverture.

  Déjà décidées par vous, sans changement : L018, L019 (5400–6300), L021,
  L022 (corrigées 5500–6100). Déjà prouvée : L029.

## Résultats de la revue (2026-10-07)

**Temps** (`pilot-report.ts`, et temps actif mesuré dans le journal : pauses de
plus de 5 min retirées) :

| Mesure | Médiane | Moyenne | Total |
|---|---:|---:|---:|
| Brut | 10 s | 2 413 s | — |
| Actif | 9 s | 32 s | 24 min |
| 35 fiches sans incident | 8 s | 16 s | — |
| Estimation §7.4 | — | 23 s | 17 min |

La moyenne brute est faussée par L021, restée ouverte 28 h, et par les fiches
qui attendaient un correctif : L009, L020–L023, L033/L034, L041/L042. Hors
incidents, la revue va deux fois plus vite que l'estimation.

**Décisions** : 129 au total.
- 124 valeurs gardées : 84 validées, 24 candidats retenus (dont 7 bandes
  TrueRC via l'erratum), 16 variantes de la fiche ;
- 2 corrections vérifiées ;
- 2 « Inconnu », dont 1 automatique ;
- 1 sans source ;
- 4 sources ajoutées par URL, 2 fiches rejetées (Maple Wireless,
  Cherry2 4.9G).

**Contrôle par échantillon** (`audit-lot-sample.ts --size 25 --seed 2026`,
chaque décision relue contre sa source) :

| Type | Échantillon | Conformes | Erreurs |
|---|---:|---:|---:|
| Valeur prouvée validée | 12 | 12 | 0 |
| Candidat retenu (dont 3 via erratum) | 5 | 5 | 0 |
| Variante de la fiche | 6 | 6 | 0 |
| Correction | 1 | 1 | 0 |
| Sans source | 1 | non vérifiable | — |

0 erreur sur 24 décisions vérifiables, soit un taux d'erreur réel sous 12 %
environ (95 %). La valeur sans source de la D-POLE (L029, « lhcp ») n'est pas
vérifiable : la justification ne dit pas d'où elle vient, et la page parle d'un
« dipole », normalement linéaire. Elle repassera en « Inconnu » (décision du
relecteur).

**Lecture du poids prise pour une fréquence** (corrigée) : un « g » nu n'est une
fréquence que pour les bandes écrites ainsi (1.2/1.3, 2.4, 3.3, 4.9–6.0), et
jamais sur une ligne de poids (« Weight: 2.6g », « 1.6g~1.8g »).
- Évaluation identique, rejeu 33/33, réévaluation du lot : 0 champ modifié.
- Le rejet de la bande XILO AXII venait en fait d'une autre ligne : « FPV 5GHz
  band from 5.5GHz-6.0GHz », où le « 5GHz » contredit la plage. Ce rejet est
  légitime.
- Limite connue : un tableau de poids sans libellé, « 5.6g /MMCX-TL », tombe
  encore dans la bande 5.8.
