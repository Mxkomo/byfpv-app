# Champs non confirmés — SoloGood F722 60A Stack (fc-esc-stack)

Composant : `sologood-f722-60a-stack` · bundle public `bd9cd37a-b9a6-485a-8695-ac2beac1caf9`
Produit fournisseur `1b9e0bc2-f4ec-4384-92cd-a0278c6c2e4a` · source structurée revision 1

## Contexte

Même limitation que `docs/fc-esc-stack-unconfirmed-specs.md` (SoloGood F405)
et `docs/diatone-mamba-mk4-f722-app-55a-unconfirmed-specs.md` : le manuel
officiel SoloGood pour ce produit est exceptionnellement complet (voir
sologood.net et manuals.plus), mais ne documente ni le connecteur
d'alimentation de l'ESC ni la répartition exacte du poids entre les deux
cartes.

## Champs concernés et valeurs actuellement publiées

| Champ | Valeur publiée | Nature |
|---|---|---|
| `esc.power_connector_type` | `"XT60"` | Estimation — connecteur le plus courant sur ce segment, non confirmé pour ce produit précis |
| `esc.esc_weight_grams` | `14.9` | **Calculé**, pas estimé : poids total du stack (23g, confirmé officiellement) moins le poids du FC (8.1g, confirmé officiellement) |

Tous les autres champs sont confirmés par le manuel officiel SoloGood
(sologood.net, relayé par plusieurs revendeurs identiques) : `fc.mcu`
(STM32F722RET6), `fc.gyro` (ICM42688P), `fc.uart_count` (6),
`fc.blackbox_storage_mb` (16, flash embarquée), `fc.has_barometer` (true,
DPS310), `fc.has_osd` (true, AT7456E), `fc.fc_weight_grams` (8.1, valeur
officielle exacte), `fc.firmware` (Betaflight, cible SOLOGOODF722),
`esc.firmware` (BLHeli_S), `esc.continuous_current_amps`/`burst_current_amps`
(60A/65A), `min/max_battery_cells` (3S-6S des deux côtés),
`mountPatternMm`/`fcMountPatternMm`/`escMountPatternMm` (30.5x30.5mm, trous
4mm), `totalWeightGrams` (23g). `motor_output_count` (4 des deux côtés) est
déduit avec quasi-certitude logique de l'ESC 4-en-1 (même raisonnement que
les stacks précédents), malgré la mention officielle "M1-M8" côté FC qui
désigne le nombre maximal de sorties supportées par la carte, pas la
configuration réelle de ce stack quadri-moteur.

## Classification automatique corrigée manuellement

Même cause que le Mamba MK4 F722 APP 55A : le classifieur
(`fc-esc-stack-import-v1`) a marqué ce produit `unknown` (titre fournisseur
traduit "Pile SoloGood F722 60A 3-6S 30,5X30,5mm" insuffisamment reconnu,
sans toutefois lever d'ambiguïté explicite cette fois). `classification_category`
a été corrigé directement en base (`unknown`/`low`/`0` → `fc-esc-stack`/`high`/`100`)
après vérification manuelle multi-sources (manuel officiel SoloGood) que ce
produit est bien un stack FC+ESC complet.
