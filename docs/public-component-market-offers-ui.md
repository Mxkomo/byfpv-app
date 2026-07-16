# Public Component Market Offers UI

Cette tranche affiche les offres fournisseur courantes du marche actif sur la fiche publique d'un composant.

## Route publique

La route detail publique auditée est :

```text
/builder/components/[category]/[slug]
```

Elle est generee par :

```ts
createBuilderComponentDetailPath(categorySlug, componentSlug)
```

Le loader actuel de la fiche reste `loadBuilderCatalogs()` suivi de `resolveBuilderComponentDetail(...)`. Le comportement existant `price_cents = null` reste `Prix non renseigné` dans le bloc de donnees principales.

## Feature gate

Le rendu des offres est protege server-side par :

```text
PUBLIC_COMPONENT_MARKET_OFFERS_UI_ENABLED=1
```

La valeur par defaut documentee dans `.env.example` est `0`. Quand le gate est desactive, aucune requete d'offres n'est lancee et la section n'est pas rendue.

La logique pure du flag est testable separement, mais la fonction utilisee par la page est exportee depuis un module `server-only`. Le flag n'est pas `NEXT_PUBLIC` et n'est pas lu cote navigateur.

## Marche actif

Le marche actif est lu server-side avec `getActiveMarketCountryCode()`, donc depuis le cookie existant `byfpv_market` et les regles canoniques du module marche. La page ne code pas `FR` en dur.

Aucun marche de secours n'est fabrique par l'UI des offres. Le `MarketCountryCode` vient du helper server-side existant et le module backend garde sa validation metier a sa propre frontiere.

Le changement de marche via le selecteur existant recharge la page avec le cookie mis a jour, puis le loader recoit le nouveau `MarketCountryCode`.

## Loader backend

La page reutilise :

```ts
loadPublicComponentMarketOffers({
  repository,
  input: { publicComponentId, market },
})
```

Le repository PostgreSQL est cree par un runtime server-only cache qui injecte un `Sql` partage dans `createPostgresPublicComponentMarketOffersRepository({ config, sql })`. Le catalogue public existant charge encore les composants via Supabase SSR ; il n'existe donc pas de repository SQL detail a partager pour cette fiche.

## Donnees affichees

Le navigateur recoit uniquement un view model :

- marche : code, label, devise ;
- etat : loaded, empty ou unavailable ;
- provider label ;
- disponibilite ;
- prix texte ;
- un seul lien final `href`.

Les publications privees, snapshots, raw payloads, IDs fournisseur internes inutiles et secrets ne sont pas envoyes au navigateur.

## Offres

Seules les publications fournisseur `published` sont prises en compte par le loader backend. Plusieurs provider products peuvent etre lies au meme composant public, et toutes les offres du marche sont affichees dans l'ordre fourni par le backend. La couche React ne retrie pas les offres.

## Prix

Le prix affiche vient uniquement de `offer.price`.

Sans prix d'offre, l'UI affiche :

```text
Prix indisponible
```

La section n'utilise jamais :

- `public.components.price_cents` ;
- le prix global fournisseur ;
- une offre d'un autre marche ;
- l'historique.

Le format reste textuel, par exemple `12.50 EUR`, sans `Number(amount)` ni `parseFloat(amount)`.

## Disponibilite

Mappings :

- `available` -> `Disponible` ;
- `unknown` -> `Disponibilité inconnue` ;
- `unavailable` -> `Indisponible`.

CTA :

- `available` avec lien -> `Voir l’offre` ;
- `unknown` avec lien -> `Consulter l’offre` ;
- `unavailable` -> aucun CTA actif ;
- absence de lien -> etat non cliquable.

## URL marchand

L'UI utilise uniquement `offer.offerUrl`, deja choisi par le backend avec priorite affiliate URL puis product URL. Elle ne reconstruit jamais d'URL affiliee.

Les liens externes utilisent :

```html
rel="sponsored noopener noreferrer"
```

## Etats

Etat vide :

```text
Aucune offre disponible pour ce marché.
```

Etat erreur sure :

```text
Les offres sont temporairement indisponibles.
```

Une erreur d'offres ne masque pas la fiche composant. Une incoherence backend ne produit jamais une fausse offre.

Exception : si le backend indique `public-component-not-found`, la page conserve le comportement 404 de la fiche et appelle `notFound()`. Les autres erreurs d'offres (`invalid-input`, `invalid-market`, `invalid-database-data`, `repository-error` ou erreur inconnue) conservent la fiche et affichent l'etat indisponible generique.

## Cache

La separation FR/PL/etc. est garantie car le marché actif est lu au rendu server-side et passe explicitement au loader comme partie de l'input. Aucun cache global d'offres sans clé marche n'est introduit.

## Read-only

Cette tranche n'ajoute aucune ecriture :

- pas de Server Action ;
- pas d'`INSERT` ;
- pas d'`UPDATE` ;
- pas de `DELETE` ;
- pas d'evenement d'audit.

Aucune migration n'est creee.

## Validation visuelle

Avec le serveur lance manuellement, verifier :

- `/builder/components/[category]/[slug]` pour un composant publie ;
- marche FR ;
- un second marche via le selecteur si disponible ;
- gate desactive : section absente ;
- gate active : section visible ;
- cas sans offre : message vide clair ;
- cas avec offre : provider, prix, disponibilite et lien marchand.
