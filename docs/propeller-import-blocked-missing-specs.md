# Import hélice 5 pouces bloqué — champs sans donnée source fiable

Catégorie : Hélice (`propeller`) · Recherche : hélices 5 pouces compatibles
avec la Frame `geprc-mark5-o4-pro-wide-x` (`max_prop_size_inches: 5`)

## 1. Schéma vérifié avant la recherche

`PropellerSpecificationsSchema` (`src/features/catalog/propeller-specifications.ts`)
est **aussi strict** que `FlightControllerSpecificationsSchema`/`EscSpecificationsSchema` :
`.strict()`, 8 champs tous requis, aucun champ nullable/optionnel (contrairement
à `description`/`imageUrl`/`stackHeightMm` du bundle FC+ESC).

| Champ | Contrainte |
|---|---|
| `diameter_inches` | nombre strictement positif |
| `pitch_inches` | nombre strictement positif |
| `blade_count` | entier strictement positif |
| `shaft_hole_mm` | nombre strictement positif |
| `hub_thickness_mm` | nombre strictement positif |
| `material` | texte non vide |
| `mount_type` | texte non vide |
| `propeller_weight_grams` | nombre strictement positif |

L'extracteur automatique (`extractPropellerSpecs`,
`src/server/product-spec-extraction/product-spec-extractor.ts:736`) ne couvre
que 3 des 8 champs (`diameterIn`, `pitchIn`, `bladeCount`), et seulement en
anglais : le motif de pas exige littéralement le mot `pitch`, le nombre de
pales n'est détecté que via `3 blade`/`tri-blade`/`three blade`, et le
diamètre exige `inch`/`in`/`"` — aucune variante française (`pouces`,
`pales`, `tripales`) n'est reconnue, contrairement à l'extracteur Frame qui
gère déjà l'anglais et le français. Sur un échantillon réel de 9 annonces
cherchées en français, la classification automatique n'a identifié **aucune**
hélice (0/9 classifiées `propeller`, 8 `unknown`, 1 `motor` par erreur) et
l'extraction automatique n'a produit **aucune** spec sur aucune des 9
annonces.

## 2. Candidats inspectés manuellement (recherche + fiche produit réelle)

| Candidat | ID | Diamètre | Pas | Pales | Trou d'arbre | Matériau | Épaisseur moyeu | Type montage | Poids |
|---|---|---|---|---|---|---|---|---|---|
| iFlight Nazgul F5 | 1005008226949285 | ✅ 5" (titre + "Taille: 5inch") | ❌ absent | ✅ 3 (titre "3 pales") | ✅ 5mm (titre "trou de montage de 5mm") | ✅ "PC" (Détails → "Plastic Type: PC") | ❌ absent | ❌ absent | 🟡 "3.9g" (Détails → "Poids"), ambiguïté pièce/lot non levée |
| HQ 5X4.3X3 V2S 5043 | 1005006328299993 | ✅ 5" | ⚠️ suggéré par le numéro de modèle (convention HQProp diamètre×pas×pales) mais **jamais confirmé par un champ "pas" du vendeur** | ✅ 3 (titre) | ❌ absent | ❌ absent (seule mention vient d'un résumé **explicitement marqué "généré par IA, ne reflète pas l'opinion du vendeur"** — inadmissible) | ❌ absent | ❌ absent | ❌ champ "Poids" corrompu (valeur "5inch prop") |
| BeeRotor 5 pouces 5050 | 1005012844058053 | ✅ 5" (titre) | ❌ absent | ✅ 3 (titre) | ❌ absent | ❌ absent | ❌ absent | ❌ absent | ❌ absent — tableau Détails presque vide (seul "Origine: CN") |
| Gemfan 51433/51466/5126/Hurricane MAX (4 annonces) | — | ✅ 5"/5.1" (titre) | ❌ jamais indiqué explicitement | ✅ 2 ou 3 (titre) | ❌ absent | 🟡 "PC" mentionné pour Hurricane MAX uniquement | ❌ absent | ❌ absent | ❌ absent |

Le tableau structuré "Détails" d'AliExpress pour cette catégorie ne propose
même pas de champ pour le pas, l'épaisseur du moyeu ou le type de montage —
ce n'est pas une absence ponctuelle chez un vendeur, mais une limite du
gabarit de catégorie de la plateforme pour les hélices.

## 3. Champs bloquants (aucune donnée fiable trouvée, sur aucun candidat)

- `pitch_inches` — jamais confirmé explicitement par un vendeur ; les numéros
  de modèle (ex. "5X4.3X3", "51433") suivent des conventions constructeur
  vraisemblables mais non certaines à 100 % sans confirmation du vendeur —
  **exactement le type d'inférence "probable" que la règle interdit**.
  Affichage uniquement (fiche produit, comparateur) — pas de logique de
  compatibilité qui le consomme.
- **`mount_type`** — aucune mention, sur aucun candidat vérifié. ⚠️
  **Utilisé en dur dans `checkMotorPropellerCompatibility`**
  (`src/features/compatibility/motor-propeller-compatibility.ts:39`) : une
  égalité stricte entre `motor.propeller_mount_type` et `propeller.mount_type`
  détermine un verdict compatible/incompatible affiché à l'utilisateur.
  C'est le champ le plus critique de cette liste — une valeur inventée
  produirait potentiellement un faux verdict moteur/hélice, comme
  `fc.uart_count` pour le stack SoloGood.
- `hub_thickness_mm` — aucune mention, sur aucun candidat vérifié. Affichage
  uniquement (fiche produit) — pas de logique de compatibilité qui le
  consomme.

## 4. Champs récupérables (au moins un candidat fiable)

Sur l'iFlight Nazgul F5 (1005008226949285) : `diameter_inches` (5),
`blade_count` (3), `shaft_hole_mm` (5), `material` ("PC") sont confirmés par
le titre ou le tableau "Détails" du vendeur lui-même. `propeller_weight_grams`
(3.9g) est présent mais avec une ambiguïté non résolue (poids pièce ou lot)
qu'il faudrait lever avant utilisation.

## Décision

Import arrêté avant toute création de produit fournisseur, classification,
extraction, review ou publication. Aucune requête `--execute` n'a été
lancée. Rien n'a été publié.

## Pistes pour débloquer (non appliquées, à valider)

1. Contacter/consulter un vendeur qui documente explicitement le pas (rare
   mais pas impossible pour des marques premium comme HQProp/Gemfan qui
   publient parfois des fiches techniques PDF séparées, hors AliExpress).
2. Étendre `extractPropellerSpecs` pour reconnaître le français
   (`pouces`, `pales`, `tripales`) — améliorerait la classification/extraction
   automatique mais ne résoudrait pas l'absence structurelle de pas/épaisseur
   moyeu/type de montage chez les vendeurs.
3. Décider si `pitch_inches`/`hub_thickness_mm`/`mount_type` doivent devenir
   optionnels dans `PropellerSpecificationsSchema` — à traiter avec la même
   prudence que pour le stack FC+ESC (cf. `docs/fc-esc-stack-unconfirmed-specs.md`),
   en vérifiant d'abord si ces champs sont utilisés dans une logique de
   compatibilité avant de les rendre nullable.

## Mise à jour (2026-08-04) — `mount_type` rendu nullable

Suite à l'introduction du verdict "donnée manquante" dans le moteur de
compatibilité (Priorité 5, `src/features/compatibility/compatibility-verdict.ts`),
`mount_type` — le seul des 3 champs bloquants ci-dessus consommé par une
vérification de compatibilité (`checkMotorPropellerCompatibility`) — a été
rendu nullable dans `PropellerSpecificationsSchema`, avec sweep consumer
complet (Builder, formulaires, hydration).

**Ce changement ne suffit pas à débloquer un import réel** : `pitch_inches`
et `hub_thickness_mm` restent requis (non-nullable, hors scope de cette
session — non consommés par la compatibilité, donc non couverts par la
Priorité 5) et **aucun candidat de la liste ci-dessus, ni aucun candidat
recherché depuis, ne les documente explicitement** — la table "Détails"
AliExpress ne propose structurellement pas ces champs pour cette catégorie
(constat déjà établi section 2). Un import réel reste donc bloqué tant que
ces deux champs n'ont pas de source fiable ou ne deviennent pas nullable à
leur tour (décision produit, pas seulement technique — cf. piste 3
ci-dessus).
