# Import batterie 6S bloqué — champs sans donnée source fiable

Catégorie : Batterie (`battery`) · Recherche : batterie 6S compatible avec la
Frame `geprc-mark5-o4-pro-wide-x` et le stack `sologood-f405-55a-stack`
(2-6S sur les deux)

## 1. Schéma vérifié avant la recherche

`BatterySpecificationsSchema` (`src/features/catalog/battery-specifications.ts`)
suit le même profil que les schémas déjà vérifiés : `.strict()`, 7 champs
tous requis, aucun nullable.

| Champ | Contrainte |
|---|---|
| `chemistry` | texte non vide |
| `cell_count` | entier strictement positif |
| `capacity_mah` | entier strictement positif |
| `continuous_discharge_c` | nombre strictement positif |
| `burst_discharge_c` | nombre strictement positif, ≥ `continuous_discharge_c` |
| `connector_type` | texte non vide |
| `battery_weight_grams` | nombre strictement positif |

L'extracteur automatique (`extractBatterySpecs`,
`src/server/product-spec-extraction/product-spec-extractor.ts:623`) ne
couvre que 3 des 7 champs (`cellCount` via le motif `NS`, `capacityMah` via
`NmAh`, `chemistry` via les mots `lipo`/`lihv`) — contrairement aux hélices,
ces motifs fonctionnent aussi bien en français qu'en anglais (`6S`, `1300mah`,
`LiPo` s'écrivent à l'identique dans les titres traduits). Sur l'échantillon
réel de 10 annonces cherchées, la classification a correctement identifié
9/10 batteries (bien meilleure que les hélices).

## 2. Candidat inspecté manuellement (recherche + fiche produit réelle)

**Batterie LiPo TATTU R-LINE 3.0 6S 22.2V 1300mAh 120C** (ID 1005006108141749,
marque Teranty/TATTU, vendeur historique 19,6K abonnés) :

| Champ | Valeur | Source |
|---|---|---|
| `chemistry` | "LiPo" | ✅ Titre |
| `cell_count` | 6 | ✅ Titre ("6S") + tableau Détails ("Taille: 6S") |
| `capacity_mah` | 1300 | ✅ Titre |
| `connector_type` | "XT60" | ✅ Titre + nom de la variante SKU sélectionnée ("22.2V XT60 1Pcs") |
| `battery_weight_grams` | 208 | ✅ Tableau "Détails" réel du vendeur ("Poids: 208g") — **distinct** du résumé "Aperçu IA de l'article" qui affiche la même valeur mais est explicitement marqué "généré par IA, ne reflète pas l'opinion du vendeur" (inadmissible en soi ; ici la valeur est heureusement confirmée par le tableau structuré réel) |
| `continuous_discharge_c` | ❌ non résolu | Titre ne donne qu'un seul nombre ("120C"), sans préciser s'il s'agit du régime continu ou de pointe |
| `burst_discharge_c` | ❌ non résolu | Idem — aucune valeur distincte de décharge de pointe n'est donnée |

Un document "Mode d'emploi" (PDF hébergé par le vendeur) est lié sur la
fiche produit et pourrait contenir cette distinction, mais je ne l'ai pas
ouvert : cela nécessiterait de télécharger un fichier externe, ce qui
requiert une autorisation explicite au préalable (règle de sécurité du
poste, pas de la catégorie).

Sur les 9 autres annonces batterie 6S vues dans la recherche (GAONENG GNB,
CNHL ×2, HRB ×2, TATTU R-Line V5.0/V5), **aucune ne distingue régime continu
et régime de pointe** — chacune donne un seul "XC" ("120C", "130C", "150C").
Ce n'est donc pas une particularité de ce vendeur.

## 3. Champs bloquants (aucune donnée fiable trouvée)

- `continuous_discharge_c` — un seul nombre est donné par les vendeurs, sans
  préciser s'il s'agit du régime continu. Assigner ce nombre à
  `continuous_discharge_c` (ou en déduire un second nombre pour
  `burst_discharge_c`) serait une supposition non vérifiable — **le même
  type d'inférence "typique du segment" déjà refusé pour `esc.burst_current_amps`
  sur le stack SoloGood**.
- `burst_discharge_c` — même blocage, symétrique.

**Aucun des deux champs n'est consommé par une vérification de
compatibilité** (vérifié dans `src/features/compatibility/` et
`src/app/builder/` — usage uniquement en affichage : fiche produit,
comparateur, résumé). Contrairement à `fc.uart_count` (stack) et
`propeller.mount_type` (hélice), une valeur fausse ici n'entraînerait qu'un
affichage de régime de décharge incorrect, pas un faux verdict de
compatibilité affiché à l'utilisateur.

`connector_type` n'est pas non plus consommé par une vérification de
compatibilité pour la batterie (le champ du même nom sur les antennes vidéo
l'est, mais c'est un schéma différent) — de toute façon confirmé ici par une
source fiable, donc non bloquant.

## 4. Champs récupérables (candidat TATTU R-LINE 3.0)

`chemistry`, `cell_count`, `capacity_mah`, `connector_type`,
`battery_weight_grams` sont tous confirmés par une source fiable (titre ou
tableau "Détails" réel du vendeur, hors résumé IA).

## Décision

Import arrêté avant toute création de produit fournisseur, classification,
extraction, review ou publication. Aucune requête `--execute` n'a été
lancée. Rien n'a été publié.

## Récapitulatif du risque accumulé (catégorie par catégorie)

| Catégorie | Champ(s) bloquant(s) | Consommé par une vérification de compatibilité ? |
|---|---|---|
| FC + ESC stack (SoloGood, déjà publié) | `uart_count` (+ 10 champs affichage) | **Oui** — `uart_count` gate 5 vérifications récepteur/VTX/GPS |
| Hélice (bloqué avant publication) | `pitch_inches`, `hub_thickness_mm`, **`mount_type`** | **Oui pour `mount_type`** — gate moteur/hélice |
| Batterie (bloqué avant publication) | `continuous_discharge_c`, `burst_discharge_c` | Non — affichage seul |

## Pistes pour débloquer (non appliquées, à valider)

1. Consulter le PDF constructeur lié sur la fiche TATTU (nécessite une
   autorisation explicite pour télécharger un fichier externe).
2. Contacter/consulter un vendeur ou une fiche technique de marque premium
   (Tattu, CNHL, GNB publient parfois des datasheets séparées avec régimes
   continu/pointe distincts) hors AliExpress.
3. Décider si `continuous_discharge_c`/`burst_discharge_c` doivent devenir
   optionnels dans `BatterySpecificationsSchema` — risque plus faible que
   pour `mount_type`/`uart_count` puisqu'aucune logique de compatibilité ne
   les utilise, mais à traiter avec la même Priorité 5 pour ne pas fragmenter
   la correction catégorie par catégorie.
