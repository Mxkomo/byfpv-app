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
