# Architecture de ByFPV

Ce document décrit le code tel qu'il est. Le [README](README.md) présente le
projet, et les décisions de conception sont dans [`docs/decisions/`](docs/decisions/).

## Vue d'ensemble

```mermaid
flowchart LR
  subgraph Public["Site public (Vercel)"]
    Pages["Next.js 16 App Router<br/>src/app/[locale] (FR/EN)"]
    Out["/out/offer/[id]<br/>redirection affiliée"]
  end

  subgraph Cloud["Supabase cloud"]
    PublicSchema[("schéma public<br/>catalogue, offres, builds<br/>RLS")]
    PrivateSchema[("schéma private<br/>variantes, revue, staging")]
    Auth["Auth + Storage<br/>(photos ré-encodées)"]
  end

  subgraph Jobs["GitHub Actions"]
    CI["CI : types, lint, tests"]
    Refresh["Prix : quotidien<br/>budget d'appels"]
    Proposals["Propositions d'offres<br/>hebdomadaires (artefact)"]
  end

  subgraph Local["Poste local (jamais déployé)"]
    Review["/review<br/>revue humaine"]
    Pipeline["Import AliExpress,<br/>extraction citée, vérificateur"]
    LocalDB[("Supabase local")]
  end

  AliExpress["API AliExpress Affiliate<br/>(détail produit, SKU, liens)"]

  Pages -- "clé publique" --> PublicSchema
  Pages --> Auth
  Out --> PublicSchema
  Refresh -- "DATABASE_URL (secret)" --> PublicSchema
  Refresh --> PrivateSchema
  Refresh --> AliExpress
  Proposals -- "lecture seule" --> PublicSchema
  Proposals --> AliExpress
  Pipeline --> AliExpress
  Pipeline --> LocalDB
  Review --> LocalDB
  LocalDB -- "export SQL relu,<br/>une instruction" --> PublicSchema
```

On distingue trois chemins :

1. **Lecture publique.** Les pages Server Components lisent le catalogue
   avec la clé publique. Les règles RLS limitent ce que cette clé voit et
   écrit. Le catalogue est validé par les schémas Zod, puis le Builder
   calcule la compatibilité et le prix dans l'application, côté serveur ou
   navigateur selon la page.
2. **Écritures des utilisateurs** (builds sauvegardés, posts, commentaires,
   likes, photos). Elles passent par des Server Actions. Les mêmes règles sont
   aussi imposées par la base (contraintes et politiques RLS), parce que l'API
   REST de Supabase permet d'écrire sans passer par les actions
   (`supabase/migrations/20260924120000_harden_user_tables.sql`).
3. **Données du catalogue.** Elles sont préparées et relues **en local**,
   puis appliquées au cloud par un script SQL d'une seule instruction,
   relu avant exécution. Le site public n'a aucun chemin d'écriture vers le
   catalogue. `/review` refuse de démarrer sur une base qui n'est pas locale.

## Arborescence

| Dossier | Contenu |
|---|---|
| `src/app/[locale]/` | Pages publiques traduites (next-intl) : Builder, catalogue `components`, builds de référence `builds`, communauté, profil, guides, pages légales. |
| `src/app/review/` | Outil interne de revue : fiches importées, candidats extraits, offres proposées. Activé seulement par `PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1` et une base locale. |
| `src/app/out/` | Redirection vers le marchand. En dehors de la production, elle affiche une page neutre et ne suit jamais le lien. |
| `src/features/catalog/` | Schémas Zod par catégorie (frame, moteur, hélice, batterie, ESC, FC, stack, VTX, caméra, antenne, récepteur, GPS, buzzer, kit numérique), familles de produits, écosystèmes vidéo. |
| `src/features/compatibility/` | Moteur de compatibilité : 20 modules de règles par paire de composants, verdict commun ([0001](docs/decisions/0001-verdicts-du-moteur-de-compatibilite.md)). |
| `src/features/builder/` | Assemblage d'un build : sélection, résolution des composants, vérifications, prix, poids, choix de la meilleure offre. |
| `src/server/aliexpress/` | Client de l'API Affiliate : signature, opérations, schémas de réponse, reprise après `ApiCallLimit`. |
| `src/server/aliexpress-*-ingestion/` | Import par catégorie : recherche, classification, extraction de caractéristiques en staging privé. |
| `src/server/*-publication*`, `*-withdrawal` | Publication et retrait transactionnels d'une fiche, avec des contrôles de qualité par catégorie. |
| `src/server/spec-quote-*`, `review-candidates/` | Vérification des valeurs par citation, garde-fous d'attribution, provenance ([0002](docs/decisions/0002-provenance-obligatoire-des-valeurs.md)). |
| `src/server/offer-matching/` | Rattachement des annonces aux fiches, axes de variante ([0003](docs/decisions/0003-offres-par-variante.md)), export SQL vers le cloud, contrôle de dérive. |
| `src/server/market-offer-refresh/` | Règles du rafraîchissement quotidien des prix : disparition d'annonce, offres de variante, plan et budget d'appels. |
| `supabase/migrations/` | 70 migrations : schémas `public` et `private`, RLS, contraintes de cohérence, fonctions. `supabase/seed.sql` contient un instantané du catalogue public. |
| `scripts/` | Commandes d'exploitation : imports, rafraîchissement, audits, exports SQL vers le cloud. |
| `experiments/densification-extraction/` | Prototype et jeu d'évaluation de l'extraction par modèle de langage (rien n'y écrit en base). |
| `config/vitest/` | Configurations des tests de fumée et des sondes, qui appellent de vraies API et ne tournent jamais en CI. |

## Données

- **`public`** contient ce que le site affiche : `components`,
  `component_categories`, `component_families`, `component_bundles` (stacks
  FC + ESC), `component_market_offers`, `component_bundle_market_offers`,
  plus les tables utilisateur (`profiles`, `user_saved_builds`,
  `community_*`).
- **`private`** n'est jamais exposé à la clé publique : produits importés,
  variantes (`provider_product_variants`), candidats de revue, propositions
  d'offres, sources structurées.
- Une **offre** a une portée (`listing` ou `variant`), un statut de
  disponibilité, un compteur d'absences consécutives (3 absences = annonce
  retirée) et une date d'observation. Le site masque une offre qui n'a pas
  été relue depuis 7 jours.
- Une **fiche** porte ses caractéristiques dans `specifications`, en JSONB
  validé par catégorie, et leur provenance dans `specification_provenance`.

## Garde-fous transverses

- **Aucun lien affilié réel n'est suivi hors production.** Les tests
  bloquent tout `fetch` vers une page AliExpress
  (`config/vitest/setup.affiliate-guard.ts`), et un test vérifie que
  chaque configuration Vitest charge ce garde-fou.
- **Scripts.** Les scripts qui écrivent en base (rafraîchissement des prix,
  imports, import des propositions) simulent par défaut et attendent
  `--execute` ou `--apply`. Une base distante est refusée sans
  `--allow-remote`.
- **Images.** Les images des utilisateurs sont ré-encodées côté serveur
  (sharp, dans `src/server/images/`) avant stockage. Les hôtes d'images du
  catalogue sont listés explicitement.
- **SQL cloud.** Chaque script tient en une seule instruction (CTE de
  données, modification avec `returning`, puis `select` de contrôle).
  C'est donc atomique, et le script se relance sans effet de bord.

## Tests

- `npm test` lance environ 6 000 tests Vitest : règles de compatibilité,
  schémas, mappers, actions, composants React (jsdom), scripts SQL générés.
  Les tests de concurrence PostgreSQL demandent une base locale
  (`RUN_POSTGRES_INTEGRATION_TESTS=1`) et sont sautés par défaut.
- La CI (`.github/workflows/ci.yml`) lance le typage, le lint et les tests à
  chaque push et pull request sur `main`.
- Les tests de fumée (`config/vitest/*.config.ts`) appellent la vraie API
  AliExpress ou une base locale. Ils se lancent à la main, avec des
  variables d'autorisation explicites.

## Décisions

| N° | Décision |
|---|---|
| [0001](docs/decisions/0001-verdicts-du-moteur-de-compatibilite.md) | Cinq verdicts pour le moteur de compatibilité |
| [0002](docs/decisions/0002-provenance-obligatoire-des-valeurs.md) | Chaque valeur publiée a une provenance |
| [0003](docs/decisions/0003-offres-par-variante.md) | Des offres par variante plutôt que par annonce |
| [0004](docs/decisions/0004-ecosystemes-video.md) | Les écosystèmes vidéo, à côté du système vidéo |
