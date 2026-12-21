# 0004 — Les écosystèmes vidéo, à côté du système vidéo

- Date : 2026-11-10 (migration `20261110120000_add_video_ecosystem_consistency_checks.sql`)
- Code : `src/features/catalog/video-ecosystem.ts`,
  `src/features/compatibility/video-transmitter-fpv-camera-compatibility.ts`

## Contexte

Les caméras, les VTX, les kits numériques et le VTX intégré d'une carte AIO
avaient un champ texte libre, `video_system` : « Analog », « PAL »,
« NTSC/PAL », « Digital », « Walksnail Avatar »… La règle caméra ↔ VTX
comparait seulement la famille analogique ou numérique.

Or il existe plusieurs systèmes numériques qui ne communiquent pas entre eux.
Une caméra DJI sur un VTX Walksnail n'affiche rien, alors que les deux fiches
disent « Digital ». Le moteur répondait donc `compatible` pour une
combinaison qui ne marche pas.

## Décision

- Un champ structuré `video_ecosystem` s'ajoute, sans remplacer
  `video_system`. Il est optionnel et peut valoir `analog`, `dji`,
  `walksnail`, `hdzero` ou `null`. Un kit numérique ne peut pas être
  `analog`.
- Le champ n'est **jamais déduit de la marque seule**. Caddx, RunCam et
  Foxeer font des caméras analogiques et numériques, et une caméra « HD »
  n'est pas forcément HDZero. Il est renseigné fiche par fiche, à partir
  d'une source.
- Quand les deux côtés ont un écosystème, c'est lui qui décide : même
  écosystème, `compatible` ; écosystèmes différents, `incompatible`. Sinon,
  l'ancienne règle analogique ou numérique s'applique comme avant.
- La base vérifie la cohérence des deux champs avec une contrainte
  `check` : `analog` va avec un `video_system` analogique, les trois autres
  avec un `video_system` numérique. Une fiche ne peut donc pas les
  contredire, même par un script SQL écrit à la main.

## Alternatives écartées

- **Remplacer `video_system` par l'écosystème.** Il aurait fallu un
  écosystème sûr pour chaque fiche existante, sinon perdre une information
  vraie (analogique ou numérique) qui suffit à la plupart des vérifications.
- **Déduire l'écosystème de la marque ou du nom.** Ce serait faux pour les
  marques qui font les deux, et ce serait une valeur inventée (voir
  [0002](0002-provenance-obligatoire-des-valeurs.md)).
- **Un vrai/faux par paire d'écosystèmes** (table de compatibilité). Inutile
  aujourd'hui, puisque deux écosystèmes différents ne se parlent pas. À
  revoir si un adaptateur ou un mode de compatibilité apparaît.

## Conséquences

- Une caméra DJI et un VTX Walksnail sont désormais signalés incompatibles.
  Le problème n'est réglé que pour les fiches qui ont un écosystème. Les
  autres gardent l'ancienne règle.
- Ordre de déploiement imposé : d'abord la migration (contraintes), puis le
  code (les schémas stricts refusaient le champ avant), puis les valeurs.
  Les valeurs ont été proposées et relues en trois passes. Quelques fiches
  restent à `null` faute de source.
