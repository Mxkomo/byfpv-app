# ByFPV

ByFPV est une application web pour construire une configuration de drone FPV,
vérifier la compatibilité des composants et comparer des offres de marchands.

## Prérequis

- Node.js 22 ou plus récent
- npm

## Installation

```bash
npm install
```

## Configuration Supabase

Le projet utilise les dépendances officielles suivantes :

- `@supabase/supabase-js`
- `@supabase/ssr`

Crée un fichier `.env.local` à la racine du projet en partant de l'exemple :

```bash
cp .env.example .env.local
```

Puis remplace les valeurs fictives par les valeurs publiques de ton projet :

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
```

Ne publie jamais `.env.local`. N'utilise jamais la clé `service_role` dans
l'application Next.js et ne l'ajoute jamais au dépôt Git.

Les clients Supabase sont centralisés ici :

- `src/lib/supabase/env.ts` : validation des variables d'environnement.
- `src/lib/supabase/server.ts` : client Supabase pour les Server Components et
  traitements serveur.
- `src/lib/supabase/client.ts` : client navigateur pour les futurs Client
  Components.

## Développement

```bash
npm run dev
```

L'application est ensuite disponible sur [http://localhost:3000](http://localhost:3000).

La route [http://localhost:3000/health](http://localhost:3000/health) permet de
vérifier que Next.js fonctionne et que les variables Supabase sont présentes,
sans afficher de secret ni d'URL complète.

## Scripts npm

- `npm run dev` : lance le serveur de developpement Next.js.
- `npm run build` : genere une version de production.
- `npm run start` : lance la version de production apres un build.
- `npm run lint` : execute ESLint.
- `npm run typecheck` : verifie le typage TypeScript sans generer de fichiers.
- `npm test` : execute la suite Vitest.
- `npm run market-offers:refresh` : rafraîchit `price_amount`/`affiliate_url`
  dans `public.component_market_offers` et `component_bundle_market_offers`
  depuis l'API AliExpress. `--dry-run` par défaut ; `--execute
  --confirm-local-write REFRESH-MARKET-OFFERS` pour appliquer (base locale
  uniquement, sauf `--allow-remote` explicite — voir la section GitHub
  Actions ci-dessous).

## GitHub Actions — rafraîchissement des prix

Le workflow [`refresh-prices.yml`](.github/workflows/refresh-prices.yml)
exécute `market-offers:refresh --execute --allow-remote` contre la base
cloud tous les lundis à 6h UTC (déclenchement manuel possible via
`workflow_dispatch`). Il faut configurer 4 secrets dans **Settings > Secrets
and variables > Actions** du dépôt GitHub :

| Secret | Où le trouver |
|---|---|
| `ALIEXPRESS_APP_KEY` | Console développeur AliExpress Affiliate, même valeur que `.env.local`. |
| `ALIEXPRESS_APP_SECRET` | Idem. |
| `ALIEXPRESS_TRACKING_ID` | Idem. |
| `DATABASE_URL` | Dashboard Supabase du projet cloud > **Project Settings > Database > Connection string** (onglet **URI**). Copier la chaîne `postgresql://postgres:[YOUR-PASSWORD]@...` et remplacer `[YOUR-PASSWORD]` par le mot de passe de la base, visible (ou régénérable) sur la même page, section **Database password**. |

`DATABASE_URL` doit être une connexion Postgres directe avec les droits
d'écriture — **pas** `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` :
la clé publique n'a qu'un accès `SELECT` (RLS) sur les tables d'offres, elle
ne peut pas écrire les prix rafraîchis.

## Tests

`npm test` exécute la suite Vitest complète, y compris les tests unitaires et
la plupart des tests d'intégration. Deux suites de concurrence PostgreSQL
sont volontairement exclues de cette exécution par défaut :

- `src/server/frame-republication/frame-republication-concurrency.integration.test.ts`
- `src/server/public-component-slug-repair/public-component-slug-namespace-concurrency.integration.test.ts`

Ces tests vérifient les verrous avisory PostgreSQL (`pg_advisory_xact_lock`,
`for update`) sous accès concurrent réel : ils ont besoin d'une base
PostgreSQL locale (typiquement `supabase start`) et sont sautés par défaut
(`describe.skip`) pour ne pas dépendre d'une base disponible dans tous les
environnements. Pour les lancer manuellement :

```bash
supabase start
RUN_POSTGRES_INTEGRATION_TESTS=1 npm test -- concurrency.integration
```

Ces suites ne font pas encore partie d'une CI automatisée — ce sujet sera
traité avec la mise en place de la CI/production. En attendant, il est
recommandé de les exécuter manuellement après toute modification touchant
la republication de frame ou la réparation d'alias de slug de composant.

## Structure générale

```text
src/
  app/
    builder/
      page.tsx
    components/
      page.tsx
    health/
      page.tsx
    globals.css
    layout.tsx
    page.tsx
  lib/
    supabase/
      client.ts
      env.ts
      server.ts
```

- `src/app/page.tsx` : page d'accueil.
- `src/app/builder/page.tsx` : route temporaire du configurateur.
- `src/app/components/page.tsx` : route temporaire du catalogue.
- `src/app/health/page.tsx` : diagnostic public de l'application.
- `src/app/globals.css` : styles globaux Tailwind CSS.
