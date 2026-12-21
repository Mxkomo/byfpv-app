# Public Component Market Offers

Cette tranche ajoute une lecture backend read-only des offres fournisseur de marche associees a un composant public publie.

## Relation lue

Le service suit uniquement la relation explicite :

```text
public.components.id
  -> private.provider_product_publications.public_component_id
  -> private.provider_product_publications.provider_product_id
  -> private.provider_product_market_offers.provider_product_id
```

Seules les publications `published` sont prises en compte. Les publications `unpublished` et `withdrawn` sont ignorees pour le catalogue public.

## Tables d'offres

`private.provider_product_market_offers` represente l'etat courant. Sa cle canonique est unique sur `(provider_product_id, country_code)`.

`private.provider_product_market_offer_observations` represente l'historique immutable des observations. Cette table n'est pas lue par ce service.

## Marche et devise

Le marche est obligatoire et doit etre un `MarketCountryCode` canonique. La devise attendue est resolue avec `getMarketCurrencyCode`.

Le service ne fait aucune conversion FX. Une offre dont la devise ne correspond pas a la devise attendue du marche est traitee comme une donnee incoherente.

## Prix

Le prix public ne vient pas de `public.components.price_cents`, qui reste hors fallback. Le service ne lit pas non plus `private.provider_products.price_amount` ni `price_currency`.

Dans `private.provider_product_market_offers`, `price_amount` est stocke en `text`, pas en `numeric(precision, scale)`. Il n'existe donc pas de precision ou d'echelle SQL numerique a appliquer. La contrainte SQL actuelle est :

```sql
price_amount is null
or price_amount ~ '^(0|[1-9][0-9]*)(\.[0-9]+)?$'
```

Le service reproduit cette contrainte textuelle et ajoute la regle metier de prix strictement positif. Il refuse donc :

- notation scientifique ;
- signe `+` ou `-` ;
- whitespace ;
- montant nul comme `0` ou `0.0` ;
- paire prix/devise incomplete.

Si une offre courante n'a pas de prix, le resultat contient `price: null`.

Les montants sont compares comme des chaines decimales validees, sans `Number` ni `parseFloat`, afin d'eviter toute perte de precision sur de grands montants ou sur les dernieres decimales.

La devise est validee strictement contre la devise attendue du marche. `EUR` est accepte pour un marche EUR, mais `eur` est refuse. Aucune normalisation silencieuse et aucune conversion FX ne sont effectuees.

## URLs

Le service retourne les URLs deja stockees dans l'offre courante : `affiliate_url` et `product_url`. `offerUrl` privilegie `affiliate_url`, puis `product_url`. Les URLs doivent etre HTTP/HTTPS. Aucune URL n'est reconstruite et aucun appel reseau n'est effectue.

## Multi-source

Un composant public peut etre relie a plusieurs produits fournisseur via plusieurs publications `published`. Le resultat peut donc contenir plusieurs offres pour un meme composant et un meme marche, au maximum une par `(provider_product_id, country_code)` selon la contrainte SQL de l'etat courant.

## Tri

Les offres sont retournees dans un ordre deterministe :

1. disponibilite `available`, puis `unknown`, puis `unavailable` ;
2. prix croissant par comparaison decimale exacte quand un prix est present ;
3. provider ;
4. provider product id.

Le service ne trie jamais des devises melangees : chaque resultat est borne au marche demande et a sa devise attendue.

Les chaines `provider` et `providerProductId` sont comparees avec un comparateur ordinal pur, pas avec `localeCompare`, afin que le tri ne depende pas de la locale d'execution.

## Resultat vide

Un composant public existant sans publication `published`, ou sans offre courante pour le marche demande, retourne `offers: []`. Un composant inexistant retourne une erreur sure `public-component-not-found`.

## Projection PostgreSQL

La projection PostgreSQL est minimale et se fait avec une seule requete SQL `LEFT JOIN` partant de `public.components`.

Cette requete lit dans un seul snapshot de statement :

- le composant public ;
- les publications `published` liees ;
- les produits fournisseur correspondants ;
- l'offre courante du marche demande quand elle existe.

`publication_status = 'published'` et `offer.country_code = marche` sont places dans les clauses `ON` des `LEFT JOIN`, pas dans le `WHERE`, afin de conserver le cas "composant existant sans publication" et le cas "provider publie sans offre du marche". Cela evite aussi une fenetre entre plusieurs lectures successives publication/offre.

Les colonnes selectionnees restent limitees a :

- existence du composant public ;
- publications `published` liees au composant ;
- `provider`, `external_product_id` et `provider_product_id` ;
- offre courante du marche : marche, disponibilite, prix, devise, URLs, date d'observation.

Le service ne lit pas :

- raw payload ;
- snapshots ;
- historique des offres ;
- extraction specs ;
- classification ;
- prix fournisseur global ;
- secrets.

## Read-only

Le module ne contient aucune mutation SQL. Il ne modifie pas :

- `public.components` ;
- `private.provider_products` ;
- `private.provider_product_publications` ;
- `private.provider_product_market_offers` ;
- l'historique d'offres.

## Smoke local

`npm run public-component-market-offers:smoke` est desactive par defaut.

Pour l'activer localement :

```bash
PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_ALLOW_DB_READ=1 \
npm run public-component-market-offers:smoke
```

Le smoke est local-only, refuse toute DB distante, ouvre un seul pool PostgreSQL avec `max: 1`, et reste strictement read-only. Son resume ne contient ni prix detailles, ni URLs, ni raw payload, ni `DATABASE_URL`.

## UI

Aucune UI n'est modifiee dans cette tranche. L'integration catalogue/builder market-aware viendra dans une tranche ulterieure.
