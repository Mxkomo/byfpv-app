# Market Location Context

Cette tranche ajoute un contexte de marché partagé et serveur-first pour ByFPV.
Elle permet de choisir un pays supporté sans encore modifier les prix, les
liens fournisseur ou la disponibilité.

## Objectif

Le contexte de marché fournit :

- une liste canonique de pays supportés ;
- un type `MarketCountryCode` dérivé de cette liste ;
- un pays par défaut ;
- une validation stricte ;
- une préférence persistée dans un cookie ;
- une lecture côté serveur ;
- un sélecteur visible pour le site public et `/review`.

## Marchés Supportés

Les marchés initiaux sont configurés dans le code :

- `FR` — France ;
- `BE` — Belgique ;
- `DE` — Allemagne ;
- `ES` — Espagne ;
- `IT` — Italie ;
- `NL` — Pays-Bas ;
- `PT` — Portugal ;
- `PL` — Pologne.

`FR` est le marché par défaut. C’est un choix produit initial, pas une
géolocalisation automatique.

## Validation

Seuls les codes présents dans la liste canonique sont acceptés. Les entrées sont
trimées et normalisées en uppercase avant validation. Un code inconnu, une
chaîne vide, un tableau, un objet ou un nombre est refusé.

Le type TypeScript `MarketCountryCode` est dérivé de `SUPPORTED_MARKETS`; il n’y
a pas d’union maintenue séparément.

## Cookie

La préférence explicite est stockée dans :

```text
byfpv_market
```

Le cookie contient uniquement le code pays canonique (`FR`, `BE`, etc.). Il ne
contient aucune donnée personnelle détaillée.

Lors d’une sélection explicite :

- `Path=/` ;
- `SameSite=lax` ;
- durée de 1 an ;
- `HttpOnly=false` ;
- `Secure` en production.

Une simple lecture d’un cookie invalide ne réécrit pas le cookie. Le serveur
retombe seulement sur `FR`.

## Lecture Serveur

Les Server Components lisent le contexte actif via le même helper serveur. Le
site public et `/review` utilisent donc la même préférence de marché actuelle.

Il n’existe pas de système séparé `adminCountry`, `reviewCountry` ou
`catalogCountry`.

## Server Action

La Server Action de changement de marché :

1. lit `countryCode` ;
2. valide strictement le pays ;
3. écrit le cookie ;
4. revalide les routes utiles ;
5. redirige vers un chemin local sûr.

Les retours acceptés sont actuellement `/` et `/review`. Les URLs externes,
`//evil.example` et `javascript:` sont refusées et retombent sur `/`.

## Intégration Publique

Le layout global affiche un sélecteur `Pays / Marché`. Le marché actif est
visible textuellement, par exemple :

```text
Marché sélectionné : France
```

Ce texte ne signifie pas encore que les offres AliExpress sont garanties pour la
France.

## Intégration Review

`/review` affiche le même contexte avec le libellé `Marché examiné`.

Dans cette tranche :

- la queue de revue n’est pas filtrée par pays ;
- le prix affiché reste le prix fournisseur actuellement stocké ;
- le lien fournisseur reste celui actuellement stocké ;
- les produits ne sont pas masqués selon le pays.

## Ce Que Cette Tranche Ne Fait Pas

Cette fondation ne fait pas :

- géolocalisation IP ;
- demande de permission navigateur ;
- stockage d’adresse précise ;
- conversion de devise ;
- modification de `price_amount` ou `price_currency` ;
- filtrage catalogue par disponibilité pays ;
- modification de l’ingestion AliExpress ;
- création d’offres commerciales par marché ;
- migration de base de données.

## Architecture Future

La prochaine étape commerciale pourra introduire une table dédiée, par exemple :

```text
provider_product
→ provider_product_market_offer
   ├── country_code
   ├── price
   ├── currency
   ├── availability
   ├── supplier_url
   └── captured_at
```

Le `MarketContext` créé ici devra alors servir à sélectionner l’offre de marché
appropriée, sans changer la source de vérité du pays choisi par l’utilisateur.
