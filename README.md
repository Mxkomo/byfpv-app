# ByFPV

ByFPV est une application web pour construire une configuration de drone FPV,
vérifier la compatibilité des composants et comparer des offres de marchands.

## Prérequis

- Node.js 20 ou plus récent
- npm

## Installation

```bash
npm install
```

## Développement

```bash
npm run dev
```

L'application est ensuite disponible sur [http://localhost:3000](http://localhost:3000).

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
    globals.css
    layout.tsx
    page.tsx
```

- `src/app/page.tsx` : page d'accueil.
- `src/app/builder/page.tsx` : route temporaire du configurateur.
- `src/app/components/page.tsx` : route temporaire du catalogue.
- `src/app/globals.css` : styles globaux Tailwind CSS.

Supabase n'est pas encore configuré dans cette fondation.
