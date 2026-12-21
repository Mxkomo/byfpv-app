# AliExpress Product Classification

Cette tranche ajoute une première classification FPV déterministe pour les
produits fournisseur en staging privé. Elle ne publie aucun produit dans le
catalogue public ByFPV et ne modifie ni le builder, ni les règles de
compatibilité, ni les composants de démonstration.

## Objectif

Chaque produit de `private.provider_products` peut recevoir une proposition
machine :

- catégorie FPV ;
- confiance ;
- score ;
- raisons structurées ;
- version de règles.

La revue humaine reste séparée. `review_status` n’est jamais modifié par la
classification.

## Catégories

Les catégories réutilisent les slugs canoniques du builder :

```text
frame
propeller
motor
battery
esc
flight-controller
radio-receiver
video-transmitter
gps-module
buzzer
fpv-camera
video-antenna
```

`unknown` est un état fournisseur privé. Il ne devient pas une catégorie du
catalogue public.

## Normalisation

Le classificateur normalise le texte de manière déterministe :

- Unicode `NFKC` ;
- minuscules ;
- espaces compactés ;
- ponctuation transformée en séparation cohérente ;
- chiffres conservés.

Les chiffres restent utiles pour des signaux tels que `2207`, `2306`, `6S`,
`4in1`, `45A`, `5.8GHz` ou `ELRS 2.4G`.

## Scoring

Le moteur applique des règles positives et négatives par catégorie :

- signaux forts ;
- signaux secondaires ;
- patterns techniques ;
- exclusions ;
- signaux d’ambiguïté.

Le score final est borné entre `0` et `100`. Les raisons sont triées de manière
déterministe et contiennent seulement :

- `code` ;
- `weight` ;
- `evidence`.

## Confiance

La confiance dépend du score de la meilleure catégorie et de sa marge face à la
seconde catégorie :

- `high` : score élevé et marge nette ;
- `medium` : score suffisant avec marge moyenne ;
- `low` : signal faible, conflit ou `unknown`.

## Conflits et Bundles

Les produits multi-composants sont traités prudemment. Un bundle, un combo, un
stack FC + ESC ou plusieurs catégories proches peuvent produire `unknown`.

Le cas anonymisé inspiré du smoke réel :

```text
New IFlight Nazgul V2 5inch Frame with 6mm Arm With 4PCS XING 2207 Motors Pro
```

n’est pas classé `motor`. Cette tranche préfère éviter de publier une
classification trompeuse lorsqu’un produit mélange plusieurs composants.

## Champs Raw Autorisés

Le classificateur peut utiliser :

- `product_title` ;
- `first_level_category_name` ;
- `second_level_category_name`.

Il ne parcourt pas aveuglément toutes les chaînes du payload brut. Les champs de
tracking, signature, token ou credentials ne sont pas utilisés.

## Persistance

Une migration ajoute à `private.provider_products` :

- `classification_category` ;
- `classification_confidence` ;
- `classification_score` ;
- `classification_reasons` ;
- `classified_at` ;
- `classification_version`.

La version courante est :

```text
rules-v1
```

## Reclassification

Le repository sélectionne les produits jamais classifiés ou dont
`classification_version` diffère de la version courante. Aucune
reclassification massive n’est lancée automatiquement.

## Smoke Local-Only

Commande :

```bash
npm run aliexpress:classify:smoke
```

Par défaut, elle réussit sans DB et sans réseau.

Activation volontaire :

```bash
ALIEXPRESS_CLASSIFY_ALLOW_DB_WRITE=1 npm run aliexpress:classify:smoke
```

Une base non locale est refusée sauf si
`ALIEXPRESS_CLASSIFY_ALLOW_REMOTE_DB=1` est explicitement présent. Ce smoke live ne
se lance qu'à la main, jamais en CI.

Le smoke affiche uniquement un résumé agrégé.

## Limites Actuelles

- Pas d’IA externe.
- Pas de publication automatique.
- Pas d’extraction complète des spécifications techniques.
- Pas de catégorie FPV publique créée depuis `unknown`.

## Prochaine Étape

L’extraction déterministe des spécifications techniques est documentée dans
`docs/architecture/aliexpress-product-spec-extraction.md`. Elle reste en staging privé et
ne publie aucun produit sans revue humaine.
