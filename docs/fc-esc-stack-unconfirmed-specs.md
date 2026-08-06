# Champs non confirmés — SoloGood F405 55A (fc-esc-stack)

Composant : `sologood-f405-55a-stack` · bundle public `de1b0cf7-6020-421b-a732-52a2ac3c9bdd`
Produit fournisseur `e166a8a7-68e9-4fd4-b1b1-b98cfe90aa85` · source structurée revision 1

(Republié le 2026-08-06 après réinitialisation de la base locale — mêmes
valeurs documentées ci-dessous, nouveaux identifiants de ligne.)

## Contexte

`FlightControllerSpecificationsSchema` et `EscSpecificationsSchema`
(`src/features/catalog/flight-controller-specifications.ts`,
`src/features/catalog/esc-specifications.ts`) exigent une valeur pour chaque
champ, y compris ceux qu'AliExpress ne fournit jamais via l'API affiliée
(UART, poids détaillé, firmware, connecteur d'alimentation, capacité
blackbox). Lors de la publication de ce composant, ces champs ont été
remplis avec des valeurs déduites ou typiques du segment, faute
d'alternative dans le formulaire de source structurée actuel.

## Champs concernés et valeurs actuellement publiées

| Champ | Valeur publiée | Impact |
|---|---|---|
| `fc.uart_count` | `6` | **Utilisé en dur dans 5 vérifications de compatibilité** (récepteur radio, VTX, module GPS) — la valeur inventée peut produire un faux verdict compatible/incompatible affiché à l'utilisateur. Champ prioritaire pour une correction. |
| `fc.fc_weight_grams` | `6` | Affiche le poids total (AUW) d'un build utilisant ce stack |
| `esc.esc_weight_grams` | `14` | Idem |
| `totalWeightGrams` (bundle) | `20` | Idem |
| `fc.firmware` | `"Betaflight"` | Affichage fiche/comparateur uniquement |
| `fc.has_osd` | `true` | Affichage uniquement |
| `fc.has_barometer` | `false` | Affichage uniquement |
| `fc.blackbox_storage_mb` | `8` | Affichage uniquement (le schéma exige un entier strictement positif, donc `0` était impossible même pour signaler "inconnu") |
| `esc.burst_current_amps` | `65` | Affichage uniquement |
| `esc.power_connector_type` | `"XT60"` | Affichage uniquement |
| `fcEscConnection` (bundle) | `"board-to-board"` | Affichage uniquement |

Pour référence, les champs suivants sont réellement extraits ou confirmés
par le titre fournisseur, pas inventés : `mcu` (F405), `gyro` (ICM42688P),
`min/max_battery_cells` (2/6 des deux côtés), `continuous_current_amps`
(55A), `esc.firmware` (BLHeli_S), `mountPatternMm` (30.5x30.5). Les champs
`motor_output_count` (FC et ESC) et `mount_pattern_mm` par carte sont
déduits avec une quasi-certitude logique (un ESC "4-en-1" a 4 sorties ; un
stack deux cartes partage le même perçage FC/ESC) et ne sont pas considérés
comme à risque.

## Pourquoi non corrigé immédiatement

`FlightControllerSpecificationsSchema`/`EscSpecificationsSchema` sont le
contrat partagé par **tous** les ESC et contrôleurs de vol du catalogue
(autonomes et stacks), consommé par 19 fichiers dont 5 vérifications de
compatibilité qui traitent `uart_count` comme une valeur non-nulle garantie.
Les rendre nullable est une évolution de contrat à l'échelle du catalogue,
pas une retouche locale au formulaire du stack — voir les options détaillées
dans la conversation du 2026-08-03 (assouplissement du schéma partagé,
schéma "brouillon" dédié au stack, ou ajout d'une métadonnée de confiance
par champ, qui n'existe pas aujourd'hui dans le catalogue public).

## Action de suivi

Avant toute correction du schéma catalogue ESC/FC, revoir en priorité
`fc.uart_count` de ce composant (actuellement `6`, non confirmé) car c'est
le seul champ de cette liste qui influence un verdict de compatibilité
affiché à l'utilisateur plutôt qu'un simple affichage informatif.
