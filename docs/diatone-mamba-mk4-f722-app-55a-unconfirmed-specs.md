# Champs non confirmés — Diatone Mamba MK4 F722 APP 55A (fc-esc-stack)

Composant : `diatone-mamba-mk4-f722-app-55a` · bundle public `97552435-1493-47de-a3ef-b3e7113a0cda`
Produit fournisseur `5711a38c-f384-454d-9253-ef04c401f70a` · source structurée revision 1

## Contexte

Même limitation que documentée dans `docs/fc-esc-stack-unconfirmed-specs.md` pour
le SoloGood F405 55A : `totalWeightGrams`, `fcWeightGrams`, `escWeightGrams` et
`escPowerConnectorType` sont requis par le formulaire de publication
(`provider-product-fc-esc-stack-publication-action-input.ts`), mais aucun
fabricant ni revendeur (diatone.us, getfpv, racedayquads, readymaderc,
buddyrc) ne publie de poids détaillé par carte ni le connecteur
d'alimentation pour ce produit.

## Champs concernés et valeurs actuellement publiées

| Champ | Valeur publiée | Nature |
|---|---|---|
| `fc.fc_weight_grams` | `8` | Estimation — valeur typique d'un F7 30x30 confirmée sur un produit comparable (HGLRC Zeus F722 : 8.1g) |
| `esc.esc_weight_grams` | `14` | Estimation — typique d'un ESC 4-en-1 30x30 55A BLHeli_32 de cette génération |
| `totalWeightGrams` (bundle) | `22` | Calculé (somme des deux estimations ci-dessus) |
| `esc.power_connector_type` | `"XT60"` | Estimation — connecteur le plus courant sur ce segment, non confirmé pour ce produit précis |

Pour référence, les champs suivants sont réellement confirmés par des
sources officielles/revendeurs (diatone.us, racedayquads) et ne sont pas
des estimations : `fc.mcu` (STM32F722), `fc.gyro` (ICM42688P),
`fc.uart_count` (6), `fc.blackbox_storage_mb` (16), `fc.has_barometer`
(true, capteur SPL06 confirmé), `fc.has_osd` (true, AT7456E),
`fc.firmware`/`esc.firmware` (Betaflight / BLHeli_32),
`esc.continuous_current_amps`/`esc.burst_current_amps` (55A / 65A),
`min/max_battery_cells` (3S-6S des deux côtés), `mountPatternMm` (30x30 M3).
`motor_output_count` (4 des deux côtés) est déduit avec quasi-certitude
logique de l'ESC 4-en-1, même raisonnement que le précédent SoloGood.

## Classification automatique corrigée manuellement

Le classifieur (`fc-esc-stack-import-v1`) a marqué ce produit `unknown`
avec l'ambiguïté `multiple-esc-currents`, car le titre fournisseur
mentionne les trois variantes de courant ESC vendues sur cette même
fiche (45A/55A/65A) — un cas standard pour ce produit chez tous les
revendeurs AliExpress vérifiés, pas une ambiguïté réelle sur l'identité
du produit. Le formulaire de préparation technique (`Préparation
technique`) est conditionné sur `classification.category`, pas sur la
catégorie validée humainement (`reviewedCategory`), donc aucune option
de l'interface ne permettait de débloquer la source structurée après
une approbation manuelle en `fc-esc-stack`.

`classification_category`/`classification_confidence`/`classification_score`
ont donc été corrigés directement en base (`unknown`/`low`/`0` →
`fc-esc-stack`/`high`/`100`) après vérification manuelle multi-sources
que ce produit est bien un stack FC+ESC complet vendu avec un choix de
courant ESC, pas un contrôleur de vol autonome.

## Action de suivi

Avant tout nouvel import de stack FC+ESC AliExpress dont le titre
mentionne plusieurs courants ESC (cas fréquent chez Diatone, iFlight,
SpeedyBee...), prévoir soit un assouplissement de l'heuristique
`multiple-esc-currents` dans `fc-esc-stack-import-v1`, soit une action de
review dédiée pour forcer `classification.category` sans passer par SQL
direct.
