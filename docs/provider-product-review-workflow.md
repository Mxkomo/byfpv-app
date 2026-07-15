# Provider Product Review Workflow

Cette tranche ajoute le socle backend d’une revue humaine pour les produits
fournisseur importés. Elle ne publie aucun produit dans le catalogue public et
ne modifie pas le builder.

## Objectif

Pipeline :

```text
produit fournisseur
→ classification
→ specs extraites
→ file de revue
→ décision humaine
→ pending / approved / rejected
→ événement d’audit
```

## Source de Vérité

Le statut courant reste exclusivement :

```text
private.provider_products.review_status
```

La catégorie validée humainement, lorsqu’elle existe, reste également portée
par le produit courant :

```text
private.provider_products.reviewed_category
```

`classification_category` reste la sortie automatique du classifieur. Elle
n’est jamais écrasée par une décision humaine. Aucune table de statut courant
parallèle n’est créée.

Les statuts réellement présents dans la contrainte existante sont :

- `pending`
- `approved`
- `rejected`

## File de Revue

La file lit uniquement les données privées déjà normalisées :

- identité fournisseur ;
- titre ;
- `review_status` courant ;
- `reviewed_category` courant ;
- classification stockée sur `private.provider_products` ;
- dernière extraction de specs correspondant à la version courante
  `spec-rules-v2`, si elle existe.

Elle peut aussi exposer un lien fournisseur et des images validés à partir des
colonnes normalisées `affiliate_url`, `product_url`, `image_url` et de champs
snapshot explicitement projetés (`product_detail_url`,
`product_main_image_url`, `product_small_image_urls`). Elle ne charge pas les
snapshots bruts et ne retourne aucun `raw_payload`.

## Lecture Produit

La lecture détaillée retourne :

- identité fournisseur ;
- external product id ;
- titre ;
- statut courant ;
- catégorie validée ;
- contexte de classification ;
- extraction de specs courante éventuelle ;
- historique de revue.

Un produit absent produit une erreur sûre `not-found`.

## Actions

Le service métier permet de passer vers un statut canonique :

- `pending`
- `approved`
- `rejected`

Les transitions supportées sont :

- `pending` → `approved`
- `pending` → `rejected`
- `approved` → `pending`
- `approved` → `rejected`
- `rejected` → `pending`
- `rejected` → `approved`

Une transition vers le même statut est idempotente : elle ne met pas à jour
`updated_at` et ne crée pas d’événement d’audit.

Pour approuver un produit, une catégorie validée canonique est obligatoire.
Cette catégorie peut différer de la classification automatique. Un produit déjà
`approved` peut être soumis à nouveau avec une catégorie différente : cela crée
un vrai changement, met à jour `reviewed_category` et ajoute un événement
d’audit. Le même statut avec la même catégorie reste idempotent.

Pour `pending` ou `rejected`, la catégorie validée n’est pas supprimée
automatiquement. Elle reste la dernière décision catégorielle connue, sans
valeur de publication tant que le statut courant n’est pas `approved`.

## Notes

La note de revue est optionnelle :

- elle est trimée ;
- une chaîne vide devient `null` ;
- la longueur maximale est 2000 caractères ;
- elle ne contient pas automatiquement le titre ou le payload fournisseur.

## Audit

Chaque changement réel de statut insère un événement immuable dans :

```text
private.provider_product_review_events
```

L’événement conserve :

- statut précédent ;
- statut suivant ;
- catégorie validée précédente ;
- catégorie validée suivante ;
- note normalisée ;
- catégorie et version de classification disponibles ;
- extraction de specs `spec-rules-v2` disponible ;
- date de création.

Il ne stocke pas :

- raw payload ;
- App Key ;
- App Secret ;
- tracking ID ;
- signature ;
- token ;
- `DATABASE_URL` ;
- credentials.

Il n’y a pas de `reviewed_by` dans cette tranche, car aucun système
d’identité admin n’existe encore.

## Transaction Atomique

Le repository PostgreSQL réalise le changement de statut et l’insertion de
l’événement dans une transaction unique :

1. verrouillage du produit ;
2. lecture du statut courant et de `reviewed_category` ;
3. retour immédiat si le statut et la catégorie validée sont inchangés ;
4. lecture du contexte classification/specs ;
5. mise à jour de `review_status`, `reviewed_category` et `updated_at` ;
6. insertion de l’événement d’audit ;
7. commit.

En cas d’échec, aucun demi-changement ne doit persister.

## Sécurité

La table d’audit est dans le schéma `private`, active RLS, ne crée aucune
policy publique et révoque les accès à `public`, `anon` et `authenticated`.

Les erreurs PostgreSQL inconnues sont converties en `repository-error` avec un
message générique. Elles n’exposent pas SQL, contraintes, valeurs insérées,
identifiants de connexion ou secrets.

## Limites Actuelles

- Pas d’interface visible.
- Pas de route publique.
- Pas d’authentification admin.
- Pas de publication automatique.
- Pas de création de composant public.
- Pas de modification du builder.
- Pas de modification des règles de compatibilité.
- Pas d’appel AliExpress, d’IA externe ou de scraping.

## Prochaine Étape

La suite logique est une interface d’administration authentifiée permettant de
consulter la file, lire le contexte de décision et appliquer les statuts de
revue sans exposer les données privées.
