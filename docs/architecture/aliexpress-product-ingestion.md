# AliExpress Product Ingestion

Cette tranche ajoute une ingestion serveur contrôlée des produits AliExpress
vers une zone de staging privée. Elle ne publie aucun produit dans le catalogue
public ByFPV et ne modifie pas le builder.

## Architecture

Pipeline :

```text
AliExpress
→ produit fournisseur brut assaini
→ normalisation minimale
→ lien affilié
→ staging privé
→ review_status = pending
```

Les données brutes sont limitées au produit fournisseur décodé et validé. Les
enveloppes HTTP, paramètres signés, credentials, tracking IDs, cookies et
headers ne sont pas persistés.

## Tables de staging

La migration crée le schéma `private` et trois tables :

- `private.provider_ingestion_runs` : une ligne par exécution.
- `private.provider_product_snapshots` : une photographie brute assainie par
  produit ingéré.
- `private.provider_products` : l’état courant normalisé de staging.

Les tables activent RLS et ne créent aucune policy publique. Les privilèges
`anon` et `authenticated` sont révoqués.

## Raw et normalisé

`provider_product_snapshots.raw_payload` conserve le produit fournisseur brut
assaini. `provider_products` ne conserve que les champs machine minimaux :
titre, image, URL produit, URL affiliée, montant et devise.

Aucune catégorie FPV, aucun poids, aucune compatibilité et aucune spécification
technique ne sont extraits dans cette tranche.

## Assainissement et hash

Avant persistance, `sanitizeProviderPayload` supprime récursivement toute clé
dont le nom contient :

```text
secret, sign, token, tracking, app_key, authorization, cookie
```

Le payload est borné à 256 KiB par produit. Le hash est un SHA-256 hexadécimal
calculé sur un JSON canonique dont les clés d’objet sont triées.

## Idempotence

`private.provider_products` est unique sur `(provider, external_product_id)`.
Une réingestion :

- ne crée pas de doublon produit courant ;
- peut créer un nouveau snapshot ;
- préserve `first_seen_at`, `created_at` et `review_status` ;
- met à jour les champs machine, `last_seen_at`, `last_ingestion_run_id`,
  `last_snapshot_id` et `updated_at`.

Un produit `approved` ou `rejected` ne revient jamais automatiquement à
`pending`.

## Sécurité DB

L’écriture passe par un accès PostgreSQL serveur `DATABASE_URL`, jamais par la
clé publique Supabase ni par une clé privilégiée exposée au navigateur.

Variable serveur :

```text
DATABASE_URL=
```

Le diagnostic DB n’expose que `configured`, `host` et `database`. Il ne retourne
jamais username, password, query string ou URL complète.

## Smoke Local-Only

Commande :

```bash
npm run aliexpress:ingest:smoke
```

Par défaut, elle réussit sans appel réseau et sans écriture DB.

Activation volontaire :

```bash
ALIEXPRESS_LIVE_INGEST=1 \
ALIEXPRESS_INGEST_ALLOW_DB_WRITE=1 \
ALIEXPRESS_INGEST_QUERY="fpv motor" \
ALIEXPRESS_INGEST_LIMIT=5 \
npm run aliexpress:ingest:smoke
```

La limite du smoke est 1 à 10 produits. Une base non locale est refusée sauf si
`ALIEXPRESS_INGEST_ALLOW_REMOTE_DB=1` est explicitement présent. Ce smoke live ne
se lance qu'à la main, jamais en CI.

Le résumé autorisé contient uniquement :

- `runId`
- `provider`
- `sourceQuery`
- `fetchedCount`
- `uniqueProductCount`
- `storedCount`
- `missingAffiliateLinkCount`

## Limites Actuelles

- Aucune publication automatique dans `public.components`.
- Aucune classification FPV.
- Aucune extraction de spécifications techniques.
- Aucune UI d’administration.
- Aucune synchronisation périodique ou cron.

## Prochaine Étape

La classification FPV déterministe est documentée dans
`docs/architecture/aliexpress-product-classification.md`. La suite logique après cette
classification est l’extraction des spécifications techniques, toujours avec
revue humaine avant publication.
