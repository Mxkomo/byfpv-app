# Provider Product Review UI

Cette tranche ajoute une interface locale et interne pour lire la file de revue
des produits fournisseur et appliquer les statuts de revue.

## Routes

- `/review`
- `/review/[providerProductId]`

Ces routes ne sont pas ajoutées à la navigation publique principale.

## Feature Gate

L’interface est désactivée par défaut.

Activation locale explicite :

```bash
PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1
```

Sans cette variable exacte, les pages et les Server Actions retournent un
comportement discret de type `notFound()`.

## Local-Only

Cette tranche précède l’authentification admin. L’UI refuse donc toute base de
données non locale.

Il n’existe pas d’override remote pour l’UI dans cette tranche.

## Accès Aux Données

Le navigateur ne lit jamais le schéma `private` directement. L’UI utilise côté
serveur :

- `createPostgresProviderProductReviewRepository`
- `getProviderProductReviewQueue`
- `getProviderProductReviewProduct`
- `reviewProviderProduct`

La connexion PostgreSQL est centralisée dans un runtime serveur réutilisé par
processus Next.js.

## File De Revue

`/review` affiche :

- filtre `all`, `pending`, `approved`, `rejected` ;
- limite fixe de 50 produits ;
- titre ;
- external product id ;
- statut courant ;
- classification automatique ;
- catégorie validée ou `Non définie` ;
- prix fournisseur courant ;
- confiance ;
- score ;
- présence ou absence de specs `spec-rules-v2`.
- miniature produit lorsque disponible ;
- lien fournisseur sûr lorsque disponible.

Un filtre inconnu retombe sur `all`.

## Détail Produit

`/review/[providerProductId]` affiche :

- identité fournisseur ;
- statut courant ;
- lien fournisseur ;
- prix fournisseur courant ;
- photos produit ;
- classification automatique ;
- catégorie validée ;
- extraction de specs `spec-rules-v2` si disponible ;
- historique de revue.

Les specs sont transformées en lignes lisibles. La forme `{ value, confidence,
evidence }` est reconnue, les tableaux simples sont affichés sous forme de liste
et les structures inconnues sont représentées prudemment.

## Actions

Le formulaire de détail permet :

- note optionnelle ;
- catégorie validée ;
- approbation ;
- rejet ;
- remise en attente.

La Server Action :

1. vérifie la feature gate ;
2. vérifie la DB locale ;
3. valide strictement `providerProductId`, `nextStatus`, `reviewedCategory`
   et `note` ;
4. appelle `reviewProviderProduct` ;
5. revalide `/review` et `/review/[providerProductId]` ;
6. redirige avec un feedback sûr.

Une action vers le statut déjà actif reste idempotente côté backend. L’UI peut
afficher `Aucun changement nécessaire.`

Une approbation exige une catégorie validée parmi les 12 slugs canoniques du
builder. Sans catégorie, aucune mutation n’est faite et le feedback sûr
`Sélectionnez une catégorie avant d'approuver le produit.` est affiché. Le
bouton `Approuver` reste disponible sur un produit déjà approuvé afin de
corriger la catégorie humaine ; si le statut et la catégorie sont inchangés, le
backend ne crée pas d’événement.

## Lien Fournisseur Et Photos

Le lien fournisseur est choisi avec la priorité suivante :

1. `affiliate_url` normalisée ;
2. `product_url` normalisée ;
3. `product_detail_url` explicitement projetée depuis le dernier snapshot.

Seuls les protocoles `http:` et `https:` sont acceptés. Les URLs
`javascript:`, `data:` ou invalides deviennent `null`.

Les photos utilisent `image_url` en premier, puis les champs snapshot
explicitement projetés `product_main_image_url` et `product_small_image_urls`
lorsqu’ils existent sous une forme supportée. Les URLs sont validées,
dédupliquées et limitées à 8 images. Aucun `raw_payload` complet ni snapshot
complet n’est retourné au navigateur.

## Prix Fournisseur

Le prix affiché vient des colonnes normalisées déjà persistées dans :

```text
private.provider_products.price_amount
private.provider_products.price_currency
```

Ces colonnes sont alimentées par l’ingestion fournisseur. Pour AliExpress, la
fondation sélectionne le prix courant selon la règle déjà existante :
`target_sale_price` lorsqu’il est présent, sinon `sale_price`, sinon
`original_price`. Cette UI lit donc la donnée normalisée courante et ne projette
aucun champ prix depuis le snapshot.

Le montant reste une chaîne décimale validée. La devise est validée comme code
monétaire de trois lettres et normalisée en uppercase. Si le montant ou la
devise est absent ou invalide, l’UI affiche `Prix non disponible`.

Le formatage utilise `Intl.NumberFormat("fr-FR", { style: "currency" })` avec
la devise stockée. Si le formatage échoue, l’UI utilise un fallback sûr du type
`24.90 XYZ`.

Cette tranche ne fait pas :

- conversion de devise ;
- sélection selon le pays utilisateur ;
- offre spécifique à un marché ;
- ajustement livraison ou taxes ;
- géolocalisation ;
- cookie de marché.

La future séparation produit fournisseur / offre de marché et la localisation
seront traitées dans une branche séparée.

## Catégorie Validée

`classification_category` reste la proposition automatique. `reviewed_category`
est la décision humaine courante. L’UI les affiche séparément et ne présente
jamais la classification automatique comme une validation humaine.

## Sécurité

L’interface ne retourne pas :

- raw payload ;
- snapshot fournisseur ;
- `DATABASE_URL` ;
- credentials ;
- App Key ;
- App Secret ;
- tracking ID ;
- signature ;
- token.

La Server Action ne fait aucune mutation SQL directe. Elle passe toujours par
le service métier de revue.

## Absence De Publication

`approved` signifie seulement validé dans le workflow de revue. Cette action ne
crée aucun composant public, ne modifie pas le catalogue, ne modifie pas le
builder et ne déclenche ni ingestion, ni classification, ni extraction.

## Absence D’édition Technique

L’UI ne permet pas de modifier :

- catégorie de classification ;
- confidence ;
- score ;
- specs ;
- evidence ;
- titre fournisseur ;
- affiliate URL.

## Vérification Visuelle Locale

Après revue du code, lancer manuellement un serveur local avec :

```bash
PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1 npm run dev
```

La base configurée par `DATABASE_URL` doit être locale. Codex ne lance pas ce
serveur dans cette tranche.
