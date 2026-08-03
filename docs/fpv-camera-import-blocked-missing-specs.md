# Import caméra FPV bloqué — champs sans donnée source fiable

Catégorie : Caméra FPV (`fpv-camera`) · Recherche : caméra FPV analogique
générique (aucune contrainte Frame/VTX précise demandée pour cette
catégorie)

## 1. Audit du schéma effectué avant la recherche (voir aussi la synthèse
   fournie en conversation)

`FpvCameraSpecificationsSchema`
(`src/features/catalog/fpv-camera-specifications.ts`) : 13 champs, `.strict()`.

| Champ | Consommé par une vérification de compatibilité ? |
|---|---|
| `video_system` | **Oui** — comparé strictement au `video_system` du VTX (`video-transmitter-fpv-camera-compatibility.ts`) |
| `camera_type`, `sensor_type`, `aspect_ratio`, `video_resolution`, `frame_rate_fps`, `field_of_view_degrees`, `min/max_input_voltage_volts`, `camera_format`, `camera_width_mm`, `camera_weight_grams` | Non — affichage uniquement |
| `low_light_supported` | Non — **déjà rendu nullable** en amont de cette recherche (voir le correctif de schéma proactif de cette session) |

Décision préalable (confirmée par l'utilisateur) : relâcher `low_light_supported`
en `.nullable()` avant même de lancer la recherche, les revendications
"basse lumière" étant typiquement vagues côté vendeur.

## 2. Constat empirique après inspection de 4 fiches produit réelles

Contrairement aux hélices et à la batterie (où le tableau structuré
"Détails" du vendeur contenait au moins quelques champs fiables), **les 4
fiches caméra FPV inspectées ont un tableau "Détails" systématiquement
non pertinent** : attributs génériques réutilisés d'un autre gabarit
produit (ex. "Est-ce une batterie/alimentation", "Empattement : vis",
"Taille : 155mm×25mm×66mm" — visiblement la taille du **carton
d'expédition**, pas de la caméra). Aucune des 4 fiches ne fournit un
tableau de spécifications caméra dédié.

Fiches inspectées :
1. **RunCam Racer Nano 4** (ID 1005008542992414) — titre : "1200TVL Super
   WDR CMOS FPV ... NTSC/PAL". Détails : générique RC (marque, origine, âge).
   Seul le "Aperçu IA de l'article" (explicitement non admissible, généré
   par IA) mentionne des dimensions 14×14×20mm.
2. **CADDX Ratel 2 Starlight** (ID 1005010270914950) — titre : "objectif
   2,1mm 1200TVL ... 4,5-36V". Détails : gabarit générique
   "quatre roues motrices" / "Empattement : vis" (visiblement un gabarit de
   pièce RC détachée, pas caméra).
3. **Caddx Ratel 2 V2** (ID 1005010419420320) — titre : "16:9/4:3 NTSC/PAL
   commutable" (aspect ratio **ambigu**, les deux formats étant
   commutables — même type de blocage que `battery.continuous/burst_discharge_c`).
   Détails : "Taille : 155mm×25mm×66mm" (taille de colis, pas de caméra).
4. **Foxeer Razer Mini V3** (ID 1005009885981820) — titre : "1200TVL /
   Capteur CMOS S0NY 1/3" / 4:3 5V~25V 22X22MM". Détails : gabarit
   générique ("Est-ce électrique : Pas de batterie", "Quantité : 1").

## 3. Meilleur candidat identifié : Foxeer Razer Mini V3 1200TVL

**Caméra FPV Foxeer Razer Mini V3 1200TVL / Capteur CMOS Sony 1/3" / 4:3
5V~25V 22X22MM** (ID AliExpress 1005009885981820, vendeur RCMOY FPV HOBBY
Store, 4 000+ ventes) — recherche stable sur 2 appels répétés avec
`--limit 1/2`.

| Champ | Valeur | Source |
|---|---|---|
| `video_system` | "analog" | ✅ Déduit du contexte (capteur CMOS + notation TVL = système analogique, pas numérique DJI/Walksnail/HDZero) |
| `sensor_type` | "CMOS Sony 1/3\"" | ✅ Titre ("Capteur CMOS S0NY 1/3\"" — coquille S0NY = Sony) |
| `aspect_ratio` | "4:3" | ✅ Titre — valeur **unique**, non commutable (contrairement aux fiches Caddx Ratel 2) |
| `video_resolution` | "1200TVL" | ✅ Titre |
| `min_input_voltage_volts` / `max_input_voltage_volts` | 5 / 25 | ✅ Titre ("5V~25V") |
| `camera_format` | "22x22mm" | ✅ Titre ("22X22MM") |
| `camera_type` | ❌ non résolu | Aucun libellé de "type" explicite (ex. "standalone", "AIO") sur la fiche |
| `frame_rate_fps` | ❌ non résolu | Non indiqué (les caméras analogiques CVBS ne publient généralement pas de fps distinct de la norme NTSC/PAL elle-même, mais aucune valeur n'est donnée ici) |
| `field_of_view_degrees` | ❌ non résolu | Non indiqué sur cette fiche (des fiches **voisines** du même vendeur pour un produit visuellement similaire donnent "FOV-H:98°", mais ce n'est pas la même fiche/ID — ne peut pas être reporté sans confusion de variante) |
| `camera_width_mm` | ⚠️ ambigu avec `camera_format` | "22X22MM" pourrait alimenter `camera_width_mm=22`, mais le schéma a aussi `camera_format` (texte) — redondance à clarifier, pas de deuxième source indépendante |
| `camera_weight_grams` | ❌ non résolu | Non indiqué sur cette fiche |
| `low_light_supported` | Laissé vide (nullable) | Aucune mention explicite non ambiguë sur cette fiche |

## 4. Décision

Import arrêté avant toute création de produit fournisseur, classification,
extraction, review ou publication. Aucune requête `--execute` n'a été
lancée. Rien n'a été publié.

**4 champs restent bloquants** (`camera_type`, `frame_rate_fps`,
`field_of_view_degrees`, `camera_weight_grams`), plus une ambiguïté
`camera_width_mm`/`camera_format` à clarifier — aucun n'est consommé par
une vérification de compatibilité (seul `video_system` l'est, et il est
résolu ici).

## 5. Constat général (au-delà de ce candidat)

Sur 4 fiches réelles inspectées, le tableau "Détails" structuré
d'AliExpress s'est révélé **systématiquement non pertinent** pour la
catégorie caméra FPV (contrairement aux hélices/batteries où il apportait
au moins un ou deux champs fiables). Les seules données exploitables
proviennent du titre de l'annonce, qui ne couvre en pratique que
`video_system`/`video_resolution`/`sensor_type`/`aspect_ratio`/tension/
format de montage — jamais `frame_rate_fps`, `field_of_view_degrees`,
`camera_weight_grams` ou `camera_type` sur les fiches inspectées.

## 6. Pistes pour débloquer (non appliquées, à valider)

1. Rendre `camera_type`, `frame_rate_fps`, `field_of_view_degrees`,
   `camera_weight_grams` nullables (aucun n'est consommé par une
   vérification de compatibilité) — au prix d'une fiche caméra publique
   affichant "Non communiqué" sur la majorité de ses champs techniques.
2. Chercher un candidat différent (caméra "full-size" plutôt que "mini"/
   micro, marque premium avec fiche produit plus complète) — non garanti,
   le problème semble structurel à la catégorie sur AliExpress plutôt que
   spécifique à un vendeur.
3. Clarifier la différence voulue entre `camera_format` (texte) et
   `camera_width_mm` (nombre) dans le schéma catalogue — actuellement les
   deux semblent viser la même information (taille de montage), ce qui
   complique l'extraction sans dupliquer une seule source.
4. Ne pas importer de caméra FPV pour l'instant et documenter le blocage
   (statu quo, aucune action).

## 7. Suite — pivot de candidat et import réel (session ultérieure)

L'ID 1005009885981820 documenté ci-dessus reste un produit réel et valide
(vérifié via l'API produit AliExpress par ID direct : titre et prix
confirmés), mais ne remonte via **aucune** requête de recherche testée dans
le pipeline d'import (celui-ci ne fonctionne que par recherche mot-clé —
l'API affiliate AliExpress ne propose pas de recherche par ID direct). Une
dizaine de formulations de requête ont été essayées sans succès.

**Décision (validée par l'utilisateur) : basculer sur un candidat quasi
identique qui remonte de façon stable par recherche.**

Candidat retenu : **ID 1005009829280125** — "Caméra FOXEER Razer Mini V3
basse Lateney FOV-H:98° Signal analogique 1200TVL PAL 4:3 CVBS WDR 5V-25V
12g pour Drone de course RC FPV". Stabilité vérifiée sur 3 appels
`--dry-run` consécutifs identiques (même ID, même titre, même prix, même
classification `fpv-camera`/`high`).

Ce candidat résout en réalité **mieux** que l'original :

| Champ | Valeur | Source |
|---|---|---|
| `video_system` | "PAL" (texte libre, pas d'enum strict) | ✅ Titre |
| `aspect_ratio` | "4:3" | ✅ Titre |
| `video_resolution` | "1200TVL" | ✅ Titre |
| `min/max_input_voltage_volts` | 5 / 25 | ✅ Titre ("5V-25V") |
| `field_of_view_degrees` | 98 | ✅ Titre ("FOV-H:98°") — **résolu ici**, bloquant sur l'original |
| `camera_weight_grams` | 12 | ✅ Titre ("12g") — **résolu ici**, bloquant sur l'original |
| `camera_type` | ❌ non résolu | Idem original |
| `frame_rate_fps` | ❌ non résolu | Idem original |
| `sensor_type` | ❌ non résolu | **Nouveau blocage** — absent du titre (contrairement à l'original qui donnait "S0NY 1/3\" CMOS") |
| `camera_format` / `camera_width_mm` | ❌ non résolu | **Nouveau blocage** — absent du titre (contrairement à l'original qui donnait "22X22MM") |

**Schéma catalogue étendu en conséquence** (validé par l'utilisateur,
2026-08-03) : `sensor_type`, `camera_format` et `camera_width_mm` rendus
`.nullable()` dans `FpvCameraSpecificationsSchema`
(`src/features/catalog/fpv-camera-specifications.ts`), en plus des 5 champs
déjà nullable (`camera_type`, `frame_rate_fps`, `field_of_view_degrees`,
`low_light_supported`, `camera_weight_grams`). Aucun des trois n'est
consommé par une vérification de compatibilité (seul `camera_widths_mm`
**pluriel** sur le Frame l'est — un champ distinct de `camera_width_mm`
singulier sur la caméra). Sur les 13 champs du schéma, 8 sont désormais
nullable ; seuls `video_system`, `aspect_ratio`, `video_resolution`,
`min_input_voltage_volts` et `max_input_voltage_volts` restent obligatoires.

Import exécuté avec `camera_type`, `frame_rate_fps`, `sensor_type`,
`camera_format` et `camera_width_mm` laissés vides ("Non communiqué") ;
`field_of_view_degrees` et `camera_weight_grams` confirmés depuis le titre.

## Récapitulatif du risque accumulé (catégorie par catégorie)

| Catégorie | Champ(s) bloquant(s) | Consommé par une vérification de compatibilité ? |
|---|---|---|
| FC + ESC stack (déjà publié) | `uart_count` (+ 10 champs affichage) | **Oui** — gate 5 vérifications récepteur/VTX/GPS |
| Hélice (bloqué avant publication) | `pitch_inches`, `hub_thickness_mm`, **`mount_type`** | **Oui pour `mount_type`** |
| Batterie (publiée, champs laissés vides) | `continuous_discharge_c`, `burst_discharge_c` | Non — affichage seul, rendus nullable |
| Caméra FPV (publiée, champs laissés vides — candidat 1005009829280125) | `camera_type`, `frame_rate_fps`, `sensor_type`, `camera_format`, `camera_width_mm` | Non — affichage seul, rendus nullable |
