# AliExpress Product Spec Extraction

Cette tranche ajoute une première extraction déterministe de spécifications
techniques pour les produits fournisseur déjà classifiés. Elle reste privée et
ne publie aucun produit dans le catalogue ByFPV.

## Objectif

Pipeline :

```text
produit fournisseur classifié
→ extracteur spécifique à la catégorie
→ spécifications normalisées
→ evidence
→ confiance par valeur
→ persistance privée versionnée
```

L’extraction ne contacte pas AliExpress, n’utilise pas d’IA externe et ne fait
aucun scraping.

## Catégories Couvertes

Cette version couvre uniquement :

- `frame`
- `motor`
- `propeller`
- `battery`
- `esc`
- `flight-controller`

Les autres catégories restent hors périmètre.

## Version

La version courante est :

```text
spec-rules-v1
```

Elle est séparée de la version du classificateur `rules-v1`.

## Spécifications Couvertes

Moteur :

- `kv`
- `statorDiameterMm`
- `statorHeightMm`

Batterie :

- `cellCount`
- `capacityMah`
- `chemistry`

ESC :

- `continuousCurrentA`
- `burstCurrentA`
- `inputCellMin`
- `inputCellMax`
- `architecture`

Contrôleur de vol :

- `mcu`
- `gyro`
- `mountingPatternMm`
- `inputCellMin`
- `inputCellMax`

Hélice :

- `diameterIn`
- `pitchIn`
- `bladeCount`

Frame :

- `supportedPropSizeIn`
- `wheelbaseMm`

## Evidence et Confiance

Chaque valeur extraite conserve :

- `value` : valeur normalisée ;
- `confidence` : `high`, `medium` ou `low` ;
- `evidence` : fragment court et déterministe.

Le payload brut complet n’est jamais persisté dans les résultats
d’extraction.

## Ambiguïtés

L’extracteur préfère l’absence de valeur à une valeur incorrecte. Par exemple :

- `2026 AT3520 Brushless Motor ... 900KV` n’utilise pas `2026` comme taille
  moteur ;
- `55A ESC 80A Burst` distingue courant continu et burst ;
- `45A 55A ESC` n’extrait pas de courant continu faute de contexte suffisant ;
- une épaisseur de bras `6mm arm` n’est pas un wheelbase.

## Raw Payload Autorisé

L’extracteur utilise uniquement les champs texte allowlistés :

- `product_title`
- `first_level_category_name`
- `second_level_category_name`

Il ne parcourt pas récursivement toutes les chaînes du payload et n’utilise pas
les champs de tracking, signature, token, authorization, cookie ou secrets.

## Persistance Privée

La table privée `private.provider_product_spec_extractions` stocke :

- `provider_product_id`
- `category`
- `extractor_version`
- `specs`
- `extracted_at`
- timestamps techniques

La table active RLS, ne crée aucune policy publique et ne donne aucun accès à
`public`, `anon` ou `authenticated`.

## Re-extraction

Un produit déjà extrait avec `spec-rules-v1` n’est pas retraité par un second
batch de même version. Une future version, par exemple `spec-rules-v2`, pourra
créer une nouvelle extraction.

## Smoke Local-Only

Commande :

```bash
npm run aliexpress:spec-extract:smoke
```

Par défaut, elle réussit sans DB et sans réseau.

Activation volontaire :

```bash
ALIEXPRESS_SPEC_EXTRACT_ALLOW_DB_WRITE=1 npm run aliexpress:spec-extract:smoke
```

Une base distante est refusée sauf si
`ALIEXPRESS_SPEC_EXTRACT_ALLOW_REMOTE_DB=1` est explicitement présent. Codex ne
doit pas lancer ce smoke live.

Le smoke affiche uniquement un résumé agrégé.

## Limites Actuelles

- Pas de publication automatique.
- Pas de modification du builder.
- Pas de modification des règles de compatibilité.
- Pas d’extraction pour les six catégories restantes.
- Pas de déduction de voltage batterie.

## Prochaine Étape

La suite logique est l’élargissement contrôlé aux catégories restantes et une
revue humaine avant toute publication dans le catalogue public.
