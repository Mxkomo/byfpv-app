# Import émetteur vidéo (VTX) bloqué — champs sans donnée source fiable

Catégorie : Émetteur vidéo (`video-transmitter`) · Recherche : VTX analogique
PAL, compatible avec la caméra Foxeer Razer Mini V3 déjà publiée
(`video_system: "PAL"`)

## 1. Schéma vérifié avant la recherche

`VideoTransmitterSpecificationsSchema`
(`src/features/catalog/video-transmitter-specifications.ts`) a 13 champs :
`pit_mode_supported`/`microphone_supported` sont déjà nullable (commit
`33c4e7e`) ; les 11 autres sont requis, dont 5 identifiés comme champs de
compatibilité par l'utilisateur avant la recherche : `video_system`,
`frequency_band`, `antenna_connector`, `min_battery_cells`,
`max_battery_cells`, `uart_count_required`.

## 2. Candidat trouvé et vérifié

**FT1573 5.8G 400mW VTX 48CH PAL/NTSC** (`1005012623287723`) — stable sur 3
appels `--dry-run` consécutifs (même ID, titre, prix), importé en base
locale via `--execute --confirm-local-write`
(`providerProductId b6b4afb2-547b-41a3-9023-8d31fb5f2450`, `review_status:
pending`, catégorie classifiée automatiquement `video-transmitter`,
confiance `high`).

| Champ | Statut |
|---|---|
| `video_system` | ✅ "PAL/NTSC" dans le titre — compatible avec la caméra Foxeer publiée (PAL) |
| `frequency_band` | ✅ "5.8G" dans le titre |
| `max_output_power_mw` | ✅ "400mW" dans le titre (extrait automatiquement) |
| `transmitter_type` | ✅ "analogique" dans le titre |
| `antenna_connector` | ❌ absent |
| `min_battery_cells` / `max_battery_cells` | ❌ absent |
| `uart_count_required` | ❌ absent |
| `fc_connection`, `channel_count`, `vtx_weight_grams` | ❌ absents (non bloquants — affichage uniquement) |

Sources consultées pour ce candidat :
- Titre de l'annonce (extrait de recherche)
- `getProductDetailForMarket` de l'API affiliée AliExpress — le champ
  `description` revient `null`
- Page produit AliExpress en direct — redirection systématique vers la page
  d'accueil générique (protection anti-bot), fiche produit inaccessible

Un second candidat identique en substance (`Best-FT1573`, `1005012050673617`,
même chipset, autre vendeur) a été importé dans la même passe mais présente
exactement le même trou de données.

## 3. Autres recherches tentées

- `"VTX SmartAudio MMCX 2-6S 5.8G analog"` → 0 résultat
- `"5.8G VTX SmartAudio MMCX"` → 0 résultat
- `"TX200 VTX 5.8G"` → 0 résultat
- `"AKK VTX 5.8G"` → 8 résultats, aucun ne mentionne connecteur d'antenne ou
  plage de cellules batterie dans le titre (un est un combo caméra+VTX AIO
  "600TVL NTSC" avec `video_system` différent, mentionne "SmartAudio" +
  "mode Pit" mais toujours aucune donnée batterie/connecteur)

L'absence de `antenna_connector`/`min_battery_cells`/`max_battery_cells` dans
les titres et fiches accessibles n'est pas propre à cette annonce — c'est
structurel pour la catégorie VTX sur l'API de recherche affiliée AliExpress,
au même titre que le pas d'hélice (`docs/propeller-import-blocked-missing-specs.md`)
ou le régime de décharge batterie (`docs/battery-import-blocked-missing-specs.md`).

## 4. Champs bloquants et leur consommateur de compatibilité

Contrairement à `sensor_type`/`camera_format` (caméra) ou aux champs
récepteur/antenne assouplis dans `33c4e7e` — purement affichage — **les 4
champs manquants sont chacun consommés par une vraie vérification de
compatibilité** :

- **`antenna_connector`** (avec `frequency_band`, lui documenté) →
  `checkVideoTransmitterVideoAntennaCompatibility`
  (`src/features/compatibility/video-transmitter-video-antenna-compatibility.ts`),
  égalité stricte contre `videoAntenna.connector_type`.
- **`min_battery_cells`/`max_battery_cells`** →
  `checkBatteryVideoTransmitterCompatibility`
  (`src/features/compatibility/battery-video-transmitter-compatibility.ts`),
  encadrement de `battery.cell_count`.
- **`uart_count_required`** → deux vérifications :
  `checkFlightControllerVideoTransmitterCompatibility` et
  `checkFlightControllerRadioReceiverVideoTransmitterCompatibility`
  (`src/features/compatibility/`), comparaison directe contre
  `flightController.uart_count`.

C'est exactement le cas de figure identifié dans la mémoire
"Priorité 5 — état donnée manquante" (`fc.uart_count` pour le stack SoloGood,
`propeller.mount_type` pour l'hélice) : le moteur de compatibilité ne
modélise aujourd'hui que compatible/incompatible, pas "donnée manquante".
Rendre ces champs nullable sans traiter ce cas dans les 3 fonctions
ci-dessus produirait un verdict trompeur (`number >= null` en JS), pas
une absence de verdict.

## Décision

Import de recherche/classification/extraction effectué (`--execute` lancé,
2 lignes créées dans `provider_products`, statut `pending`). **Aucune
source structurée enregistrée, aucune review approuvée, aucune publication
créée.** Les deux candidats restent en attente de review, sans données
inventées.

Le traitement systémique de l'état "donnée manquante" dans le moteur de
compatibilité reste hors périmètre de cette session (Priorité 5, non
planifiée) — décision confirmée par l'utilisateur le 2026-08-04 plutôt que
de patcher `checkFlightControllerVideoTransmitterCompatibility`,
`checkBatteryVideoTransmitterCompatibility` et
`checkVideoTransmitterVideoAntennaCompatibility` au cas par cas pour ce seul
VTX.

## Pistes pour débloquer (non appliquées, à valider)

1. Attendre Priorité 5 (état "donnée manquante" systémique dans le moteur de
   compatibilité) puis rendre ces 4 champs nullable avec un vrai traitement
   "non vérifiable" dans les 3 fonctions concernées.
2. Chercher un vendeur VTX qui documente explicitement connecteur/plage
   batterie/SmartAudio dans son titre ou sa fiche (les VTX premium type
   TBS/ImmersionRC le font parfois plus que les VTX génériques type
   "FT1573").
3. Étendre le pipeline d'extraction automatique
   (`extractVideoTransmitterSpecs`,
   `src/server/product-spec-extraction/product-spec-extractor.ts`) pour
   reconnaître ces champs quand ils apparaissent dans une fiche produit plus
   détaillée que le titre de recherche — nécessiterait d'abord un accès
   fiable aux fiches produit complètes (bloqué actuellement par la
   redirection anti-bot du navigateur).
