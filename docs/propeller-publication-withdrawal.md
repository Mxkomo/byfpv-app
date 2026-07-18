# Propeller publication withdrawal

## Objectif

Cette tranche ajoute le retrait contrôlé d'une publication fournisseur propeller déjà publiée. Le retrait ne supprime aucune donnée: le composant public reste dans `public.components`, la publication privée conserve son `public_component_id`, et l'historique privé des transitions reste append-only.

Le retrait ne permet pas de republier, remplacer ou corriger automatiquement un composant. Le remplacement d'un composant retiré est hors périmètre.

## Cycle de vie public

Une migration ajoute à `public.components`:

- `catalog_status text not null default 'active'`
- `withdrawn_at timestamptz null`

Les valeurs autorisées sont:

- `active`
- `withdrawn`

Les contraintes imposent:

- `active` implique `withdrawn_at is null`
- `withdrawn` implique `withdrawn_at is not null`

Les composants existants restent `active` par défaut. Aucune colonne provider, aucun motif public et aucun soft delete générique ne sont ajoutés.

## Motifs

Le retrait accepte uniquement un motif structuré:

- `incorrect-data`
- `duplicate`
- `discontinued`
- `test-data`
- `other`

Les libellés français sont UI-only. Le code stable est validé côté serveur et aucune note libre n'est acceptée.

## Service Transactionnel

Le service `withdrawPublishedPropeller(...)` reçoit uniquement:

- `providerProductId`
- `reasonCode`

Il retrouve la publication et le composant depuis la base. Le navigateur ne fournit jamais de `publicComponentId`, de statut, ni d'objet publication.

Ordre transactionnel:

1. `BEGIN`
2. verrouillage du provider product
3. lecture de la publication
4. vérification du lien `public_component_id`
5. verrouillage du composant public lié
6. vérification catégorie `propeller`
7. vérification `catalog_status = active`
8. mise à jour du composant vers `withdrawn`
9. transition foundation vers `withdrawn` en conservant le lien
10. événement d'audit avec note `withdrawal-reason:<code>`
11. `COMMIT`

Le retrait ne dépend pas de `review_status`, `reviewed_category`, des extractions, de la qualité ou des offres.

## Idempotence Et Incohérences

Un second appel cohérent sur:

- publication `withdrawn`
- composant `withdrawn`
- même lien conservé

retourne un résultat idempotent sans nouvel événement et sans nouvelle date.

Les incohérences sont refusées:

- publication `published` mais composant déjà `withdrawn`
- publication `withdrawn` mais composant `active`
- publication `withdrawn` sans `public_component_id`
- composant absent
- composant lié à une catégorie non-propeller

La tranche ne répare pas silencieusement ces états.

## Conservation Physique

Le retrait met uniquement à jour:

- `catalog_status = 'withdrawn'`
- `withdrawn_at = clock.now()`

Il ne modifie pas slug, catégorie, marque, modèle, description, image, prix, specs, `created_at`, ni les données fournisseur. Aucun `DELETE` sur `public.components` n'est utilisé.

## Catalogue, Builder Et Détail Public

Les lectures publiques de catalogue filtrent les composants actifs côté serveur avec `catalog_status = 'active'`.

Conséquences:

- un composant retiré n'apparait plus dans le catalogue
- il n'est plus proposé dans les sélections builder
- sa fiche publique retourne le comportement not found existant
- une configuration partagée ne le restaure pas comme composant actif
- les composants actifs historiques non liés à une publication fournisseur restent visibles

Les données sauvegardées côté navigateur ne sont pas supprimées dans cette tranche. Une UX de réparation de configuration retirée reste future.

## Offres Par Marché

Le loader public des offres considère uniquement les composants actifs. Un composant retiré produit le même comportement public qu'un composant absent: aucune offre n'est exposée. Les offres privées et observations historiques restent conservées.

## Interface Interne

La route `/review/[providerProductId]/publication` affiche une section `Retirer du catalogue` quand la publication est `published` et que les deux gates serveur sont actifs:

- `PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED=1`
- `PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED=1`

`PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED` continue de contrôler l'interface de publication. `PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED` contrôle uniquement le retrait.

Matrice:

| Publication | Withdrawal | Résultat |
| --- | --- | --- |
| `0` | `0` ou `1` | publication interne désactivée |
| `1` | `0` | publication visible, retrait masqué et bloqué |
| `1` | `1` | publication et retrait disponibles |

Seule la valeur exacte `"1"` active un gate. Une variable absente, vide, `"0"` ou `"false"` désactive la fonctionnalité correspondante.

La section demande:

- un motif structuré
- une confirmation explicite

Après succès, l'interface affiche `Retiré du catalogue`, ne présente plus de lien public comme accessible, et ne propose ni republication ni remplacement.

## Server Action Et Revalidation

La Server Action dédiée:

- vérifie le feature gate de publication et le feature gate dédié au retrait
- valide le `providerProductId` lié côté serveur
- valide le motif
- exige la confirmation
- appelle le service transactionnel
- mappe les erreurs vers des messages sûrs
- revalide les routes internes, catalogue, builder et fiche publique concernée

Elle ne fait aucune mutation SQL directe et ne reçoit pas de `publicComponentId` du formulaire. Si l'un des deux gates est désactivé, elle retourne une erreur sûre avant de lire le formulaire, d'ouvrir le runtime, d'appeler le service transactionnel ou de revalider les chemins.

## Smoke Local

Un smoke rollback-safe est ajouté via `npm run propeller-publication-withdrawal:smoke`.

Sans `PROPELLER_PUBLICATION_WITHDRAWAL_SMOKE_ALLOW_DB_WRITE=1`, il est disabled et ne charge pas `DATABASE_URL`.

Avec le flag, il reste local-only et crée une fixture synthétique entièrement isolée dans la transaction externe:

- un provider product smoke
- un snapshot et un run d'ingestion smoke nécessaires aux contraintes
- un composant public propeller smoke `active`
- une publication privée smoke `published`
- un événement initial smoke

Le smoke retire uniquement cette fixture, vérifie composant conservé, statut public `withdrawn`, publication `withdrawn`, lien conservé, événement de retrait et note structurée. Il appelle ensuite une seconde fois le service pour prouver l'idempotence sans nouvel événement ni nouvelle date.

Le rollback par sentinel est la seule restauration. Après rollback, le smoke relit les compteurs globaux et vérifie qu'aucune ligne portant les identifiants uniques de la fixture n'existe encore. Il ne sélectionne jamais la première publication réelle, ne cible jamais le composant incohérent réel et n'utilise aucun `DELETE` ou `UPDATE` compensatoire.

## Sécurité

Le retrait n'utilise pas `service_role`, n'expose pas SQL, `DATABASE_URL`, payload fournisseur, secrets, ni texte libre utilisateur. Le motif privé est structuré et déterministe.

## Étapes Ultérieures

Avant merge:

1. revue technique du diff
2. application de la migration sur Supabase local
3. smoke transactionnel rollback-safe
4. validation visuelle
5. retrait local du composant de test uniquement pendant la validation prévue
6. commit, push et PR seulement après validation
7. déploiement distant séparé après merge

VALIDATION VISUELLE REQUISE AVANT MERGE.
