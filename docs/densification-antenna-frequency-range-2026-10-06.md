# Bande des antennes en plage MHz — nouvelle mesure (2026-10-06)

## Ce qui a été fait

- **Vérité terrain** : la plage `frequencyRangeMhz` est écrite pour les 31
  sources d'antennes du jeu d'évaluation (13 le 2026-10-05 pour le pilote, 18
  le 2026-10-06), à la main, en lisant les lignes de fréquence du texte
  téléchargé, **avant** l'extraction. Règles :
  - une plage énoncée donne cette plage (« Band Width: 5.5G~6GHz »,
    « Frequency range(MHz):5500-6000 ») ;
  - une fréquence seule donne min = max (titre « 5.8G » quand rien d'autre
    n'est énoncé) ;
  - une fréquence centrale n'est pas une bande ;
  - une page sans fréquence donne `null`.

  N11 (« 4.9G ») passe de `null` à 4900-4900 : la valeur était hors
  vocabulaire, elle devient représentable.
- **Extraction** : nouvel appel Opus 5.5 sur les 31 sources avec le prompt
  `extract-v3`, qui demande la plage. Les sorties sont gardées à part dans
  `results/raw/opus@extract-v3/` (les sorties v1 restent intactes).
  - Coût : 0,58 $ ; 4,3 s par source en moyenne ; aucune erreur.
  - Commande :
    `run-eval.ts --models opus --runs 1 --parsers quote --categories video-antenna --raw-tag extract-v3`
- **Point de comparaison** : les anciennes sorties v1 (bande en centre de bande
  `frequencyMhz`) relues en plage par le pont `fieldProposal`, sans appel.

## Résultats (vérificateur complet : présence, recalcul, variante, garde-fous)

| Champ | Mesure | v1 relu en plage | **extract-v3** |
|---|---|---:|---:|
| Bande (`frequencyRangeMhz`) | justes | 6/26 | **24/26** |
| | précision | 1,00 | **1,00** |
| | rappel | 0,23 | **0,92** |
| | valeurs fausses acceptées | 0 | **0** |
| | `null` juste | 5/5 | 5/5 |
| Polarisation | rappel (fausses acceptées) | 0,80 (0) | 0,76 (0) |
| Connecteur | rappel (fausses acceptées) | 0,89 (0) | 0,93 (0) |
| **Antennes, 3 champs** | justes | 51/79 | **69/79** |
| | valeurs fausses acceptées | 0 | **0** |

- Le modèle seul (avant vérification) propose 78 valeurs justes sur 79 et
  **aucune fausse**. Le vérificateur en écarte 9 justes, et il n'en laisse
  passer aucune fausse.
- Par sous-jeu (garde-fous) :
  - original : 19/20 ;
  - ext69 : 25/27 ;
  - heldOut2 : 25/32.

  Le dernier, le plus difficile, a des pages multi-variantes.

## Les 10 valeurs justes écartées

| Source | Champ | Raison |
|---|---|---|
| A6 | bande | « Band Width: 5600-6000-MHz » : le parseur ne lit pas le tiret avant l'unité |
| H21 | bande | conflit : la page de la Momoda2 5.8G contient une phrase sur le modèle « 4.9G » |
| N07 | polarisation | liste d'options « LHCP \| RHCP » (récupérable en revue par « variante de la fiche ») |
| N08 | polarisation | le modèle n'a rien proposé |
| H02a, H02b, H02c | polarisation | la page cite plusieurs polarisations (variante non fixée) |
| H02b, H22 | connecteur | idem pour le connecteur |
| H51 | polarisation | la citation est dans la liste d'options d'autres produits |

Aucune n'est une valeur fausse ; ce sont les garde-fous qui restent prudents.
Je n'ai pas ajusté le parseur pour A6 : ce serait régler la mesure sur le jeu
d'évaluation. C'est à faire, avec un cas de test, sur une page qui n'est pas
dans le jeu.

## Réserves

- Un seul passage par source (pas de mesure de variance) et 26 bandes avec une
  vérité non nulle : un écart de ±1 représente ±4 points de rappel.
- Seules les antennes sont en plage. Les VTX gardent `frequencyMhz` (centre de
  bande), donc le moteur de compatibilité compare toujours une plage d'antenne
  à un `frequency_band` de VTX écrit à la main.
