# AliExpress API Foundation

Cette tranche prépare uniquement un connecteur serveur pour les interfaces
Business AliExpress Affiliate. Elle ne publie rien dans Supabase et ne crée
aucune interface utilisateur.

## Contrat

Source du contrat : portail AliExpress Open Platform, pages des opérations
Affiliate Business Interface.

Endpoint utilisé :

```text
POST https://api-sg.aliexpress.com/sync
Content-Type: application/x-www-form-urlencoded;charset=UTF-8
```

Le nom d’opération est transmis dans le paramètre `method`.

Opérations supportées :

- `aliexpress.affiliate.product.query`
- `aliexpress.affiliate.productdetail.get`
- `aliexpress.affiliate.link.generate`

Aucun `access_token` n’est envoyé pour ces exemples affiliés. Le paramètre
`app_signature` reste volontairement absent.

## Signature

La signature système utilise `sign_method=sha256`.

Construction :

1. rassembler paramètres système et métier, sauf `sign` ;
2. inclure `method` ;
3. trier les noms en ordre ASCII ;
4. concaténer nom puis valeur, sans séparateur ;
5. signer cette chaîne UTF-8 avec HMAC-SHA256 et l’App Secret ;
6. envoyer le digest hexadécimal en majuscules.

L’encodage `application/x-www-form-urlencoded` intervient uniquement après la
signature, au moment du transport.

## Configuration

Variables serveur attendues :

```text
ALIEXPRESS_API_BASE_URL=https://api-sg.aliexpress.com
ALIEXPRESS_APP_KEY=
ALIEXPRESS_APP_SECRET=
ALIEXPRESS_TRACKING_ID=
```

Ne jamais utiliser de préfixe `NEXT_PUBLIC_` pour ces valeurs.

Le diagnostic exposé par le connecteur masque les informations sensibles :
suffixe de l’App Key uniquement, présence du secret et du tracking ID, jamais
les valeurs complètes.

## Limites

- Recherche : `page_size` borné entre 1 et 50.
- Liens affiliés : 1 à 50 URLs, envoyées dans `source_values` sous forme de
  chaîne séparée par des virgules.
- `promotion_link_type=0` est fixé en interne.
- Les montants restent des chaînes : aucune conversion en centimes n’est faite.
- Le mapping des erreurs reste volontairement limité : les exemples fournis ne
  permettent pas de distinguer de manière fiable authentification, signature ou
  rate limit.

## Fixtures

Les fixtures sous `src/server/aliexpress/fixtures/` proviennent des
structures documentées par le portail et sont anonymisées. Elles ne doivent
contenir aucun secret, token, tracking ID personnel, signature ou réponse live
brute du compte.

La fixture de recherche conserve les champs documentés, mais son enveloppe
racine, le conteneur `products.product` et certains types numériques ont été
alignés sur un smoke test live anonymisé réalisé en juillet 2026. Aucune valeur
live réelle n’est copiée dans le dépôt.

La fixture de détail utilise également l’enveloppe de succès
`aliexpress_affiliate_productdetail_get_response` et le conteneur
`products.product`, confirmés par un smoke test live anonymisé réalisé en
juillet 2026. Aucune valeur live réelle n’est enregistrée.

La fixture de génération de lien utilise l’enveloppe
`aliexpress_affiliate_link_generate_response`, le conteneur
`promotion_links.promotion_link`, `resp_code` numérique et
`total_result_count` numérique, confirmés par un smoke test live anonymisé
réalisé en juillet 2026. Aucune valeur live réelle n’est enregistrée.

Pour anonymiser une fixture :

1. remplacer les identifiants personnels ;
2. remplacer le tracking ID par `REDACTED` ;
3. remplacer les URLs de tracking par des valeurs non actives ;
4. conserver les noms et types de champs documentés ;
5. ne jamais coller de signature ou de secret.

## Tests

Tests ordinaires :

```bash
npm test
```

Ces tests utilisent des transports factices et ne font aucun appel réseau réel.

Smoke test volontaire :

```bash
ALIEXPRESS_LIVE_SMOKE=1 ALIEXPRESS_SMOKE_KEYWORD="fpv" npm run aliexpress:smoke
```

Le smoke test lit uniquement `process.env`. Il ne charge pas `.env.local` par
lui-même. Le statut de l’application AliExpress étant actuellement Test, un
appel live peut être refusé tant que l’application n’est pas en ligne ou si le
compte ne dispose pas des permissions nécessaires.

Les logs autorisés sont limités à un résumé nettoyé : opération, product ID,
titre tronqué, devise, montant, hostnames et request ID éventuel. Ne jamais
journaliser App Secret, token, signature, tracking ID ou URL signée complète.

## Prochaine étape

La tranche suivante est documentée dans
`docs/architecture/aliexpress-product-ingestion.md`. Elle ajoute l’ingestion brute et
normalisée côté serveur dans une zone de staging privée, avant toute
classification FPV ou publication dans Supabase.
