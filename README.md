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
