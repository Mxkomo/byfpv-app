# ByFPV

[![CI](https://github.com/Mxkomo/byfpv-app/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Mxkomo/byfpv-app/actions/workflows/ci.yml)

*[English version](README.en.md)*

ByFPV aide à assembler un drone FPV pièce par pièce. Le site vérifie que les
composants choisis fonctionnent ensemble, puis compare les offres des
marchands au prix exact de chaque pièce.

**Site : [byfpv.app](https://www.byfpv.app)** (bêta, en français et en anglais)

## Le problème

Un drone FPV « fait maison » assemble une dizaine de pièces de marques
différentes :

- frame, moteurs, hélices et batterie ;
- contrôleur de vol, ESC (ou stack qui réunit les deux) ;
- récepteur radio, VTX, caméra et antenne ;
- parfois un GPS et un buzzer.

Chaque paire a ses contraintes : entraxe de fixation, plage de tension, axe
des hélices, nombre de ports série, connecteur d'antenne, système vidéo… Les
fiches produit sont incomplètes ou fausses. Et sur les places de marché, une
même annonce vend souvent plusieurs variantes à des prix très différents. Le
prix affiché peut être celui d'un accessoire.

ByFPV prend ces deux difficultés au sérieux. Une compatibilité n'est
affirmée que sur des données sourcées. Un prix n'est présenté comme exact que
s'il est celui de la pièce elle-même.

## Aperçu

<p align="center">
  <img src="docs/design/build-reference-b-2026-12-23-desktop.png" alt="Page du build de référence intermédiaire sur ordinateur : total indicatif de 490,07 €, 15 contrôles de compatibilité sur 15 dépliés sous « Voir les contrôles », puis les composants avec le prix de leur meilleure offre" width="680">
  <img src="docs/design/build-reference-b-2026-12-23-mobile.png" alt="La même page sur mobile : total indicatif et liste des 15 contrôles de compatibilité dépliée" width="190">
</p>

Build de référence B (intermédiaire), avec les contrôles de compatibilité
dépliés. Prix lus en direct sur le cloud, capture du 2026-12-23.

| Builder : choisir une antenne compatible avec son VTX | Refonte des filtres (maquette) |
|---|---|
| ![Page de choix d'une antenne vidéo dans le Builder](docs/design/filters-2026-11-02/captures/existant-antenna-desktop.png) | ![Maquette du choix d'antenne : produits regroupés par famille, verdicts et meilleure offre](docs/design/filters-2026-11-02/captures/maquette-builder-antenne-desktop.png) |

<p align="center"><img src="docs/design/filters-2026-11-02/captures/maquette-catalogue-mobile.png" alt="Maquette du catalogue sur mobile" width="320"></p>

Les captures datent du 2026-11-02. Les maquettes viennent de
[`docs/filters-redesign-2026-11-02.md`](docs/filters-redesign-2026-11-02.md).

## Fonctionnalités

- **Builder pas à pas.** À chaque étape, les options sont classées selon leur
  compatibilité avec les pièces déjà choisies. Chaque vérification affiche
  son verdict et l'explique.
- **Catalogue** de 159 fiches dans 13 catégories, plus 10 stacks FC + ESC.
  Les variantes d'un même produit (connecteur, KV, polarisation) sont
  regroupées en familles.
- **Offres marchandes** (AliExpress) relues chaque jour. L'offre la plus
  fiable passe en premier, puis la moins chère.
- **Builds de référence** avec un plafond de prix. Leur cohérence (chaque
  pièce compatible et au prix annoncé) se vérifie avec
  `npm run reference-builds:check`.
- **Comptes et communauté** : builds sauvegardés et partagés, posts, photos,
  commentaires.

## Architecture

```mermaid
flowchart LR
  Site["Site Next.js 16<br/>(Vercel, FR/EN)"] -- "clé publique, RLS" --> DB[("Supabase<br/>Postgres, Auth, Storage")]
  Jobs["GitHub Actions<br/>prix quotidiens,<br/>propositions hebdo"] --> DB
  Jobs --> Ali["API AliExpress<br/>Affiliate"]
  Local["Poste local :<br/>import, extraction,<br/>revue humaine"] --> Ali
  Local -- "export SQL relu" --> DB
```

Le site ne fait que lire le catalogue. Toutes les données du catalogue sont
préparées et relues en local, puis appliquées au cloud par un script SQL
relu. Le détail est dans [`ARCHITECTURE.md`](ARCHITECTURE.md).

**Stack technique** : TypeScript, Next.js 16 (App Router, Server Components et
Server Actions), React 19, next-intl, Tailwind CSS 4, Zod 4, Supabase
(PostgreSQL, RLS, Auth, Storage), Vitest, GitHub Actions, Vercel.

## Le moteur de compatibilité

Vingt modules de règles, dans `src/features/compatibility/`, couvrent les
paires qui comptent. Quelques exemples :

- montage moteur ↔ frame ;
- taille des hélices ↔ frame et axe moteur ;
- cellules batterie ↔ moteurs, ESC et VTX ;
- prise batterie ;
- fixation de la carte ↔ frame ;
- ports série du contrôleur de vol ↔ récepteur, VTX et GPS ;
- bande et connecteur VTX ↔ antenne ;
- système et écosystème vidéo caméra ↔ VTX.

Chaque règle rend l'un de ces verdicts :

- `compatible` ;
- `warning` (ça fonctionne avec une réserve, un adaptateur par exemple) ;
- `incompatible` ;
- `missing-data`, avec la liste des champs absents.

Un trou dans les données n'est jamais transformé en verdict : la règle dit
ce qui manque. Le choix est expliqué dans la
[décision 0001](docs/decisions/0001-verdicts-du-moteur-de-compatibilite.md).
Les écosystèmes vidéo (analogique, DJI, Walksnail, HDZero) font l'objet de la
[décision 0004](docs/decisions/0004-ecosystemes-video.md).

## Le pipeline de données

1. **Import.** Les annonces AliExpress sont lues par l'API Affiliate,
   classées par catégorie, puis leurs caractéristiques sont extraites dans
   un espace privé.
2. **Provenance.** Un modèle de langage peut proposer une valeur, mais
   toujours avec une citation de la source. Un vérificateur déterministe
   retrouve la citation dans la page, puis recalcule la valeur à partir
   d'elle seule. Sans preuve, la valeur reste vide. Chaque valeur publiée
   garde sa provenance (`proved`, `confirmed`, `erratum`, `unsourced`), et
   une valeur non sourcée compte comme manquante pour le moteur. Mesuré sur
   100 composants, avec 99 % de précision. Voir la
   [décision 0002](docs/decisions/0002-provenance-obligatoire-des-valeurs.md).
3. **Revue.** Rien n'est publié sans relecture humaine, dans `/review`, un
   outil interne qui ne tourne que sur une base locale.
4. **Offres par variante.** Le prix d'une offre est celui de **la** variante
   qui correspond à la fiche, lu par l'API SKU. Ce n'est pas le prix le plus
   bas de l'annonce : un audit avait trouvé 40 offres qui affichaient le prix
   d'un accessoire ou d'une autre pièce. Voir la
   [décision 0003](docs/decisions/0003-offres-par-variante.md).
5. **Rafraîchissement.** Une Action GitHub quotidienne relit les prix avec un
   budget d'appels et une échéance. Elle commence par les observations les
   plus anciennes. Trois réponses « produit introuvable » d'affilée retirent
   une offre. Une offre qui n'a pas été relue depuis 7 jours n'est plus
   affichée.
6. **Contrôle de dérive.** `npm run offers:cloud-drift` signale toute offre
   validée en local mais absente du cloud. Le contrôle fait partie de chaque
   check-list de déploiement.

## En chiffres

Mesuré le 2026-12-21.

| | |
|---|---|
| Fiches publiées | 159, dans 13 catégories, plus 10 stacks FC + ESC et 17 familles |
| Offres proposées | 275 |
| Code applicatif (`src/`, hors tests) | ~130 000 lignes de TypeScript |
| Tests | 5 951 tests Vitest dans 364 fichiers (~113 000 lignes), 12 s en local |
| Base de données | 70 migrations SQL |

## Démarrer en local

Prérequis : Node.js 24 (20.9 au minimum), npm, et Docker en marche (pour
Supabase en local). Les ports 54321 à 54324 et 3000 doivent être libres.

```bash
git clone <url-du-dépôt> byfpv && cd byfpv
npm ci

# Supabase local : Postgres, Auth, Storage. Au premier démarrage, la
# commande applique les 70 migrations et supabase/seed.sql (instantané du
# catalogue). Compter 2 à 3 minutes, plus le téléchargement des images
# Docker s'il n'a jamais été fait.
npx supabase start

# .env.local avec l'URL et la clé publique de la stack locale
npx supabase status -o env | sed -n 's/^API_URL=/NEXT_PUBLIC_SUPABASE_URL=/p; s/^PUBLISHABLE_KEY=/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=/p' > .env.local

npm run dev   # http://localhost:3000
```

Les autres variables de `.env.example` (clés AliExpress, `DATABASE_URL`,
outil `/review`) ne servent qu'aux imports et au rafraîchissement des prix.
Le site fonctionne sans elles. Pour arrêter la base : `npx supabase stop`.

Avec npm 12, `npm ci` signale quatre scripts d'installation bloqués
(`esbuild`, `@swc/core`, `unrs-resolver`, `@parcel/watcher`). C'est sans
effet : le site, le typage, le lint et les tests fonctionnent sans eux.

Vérifications :

```bash
npm run typecheck
npm run lint
npm test
```

## Limites

- **Un seul marchand.** Les offres viennent d'AliExpress, sur le marché
  français. Le stock n'est pas lu, seulement la présence de l'annonce.
- **Un catalogue encore petit** (159 fiches). La publication reste manuelle,
  parce que l'extraction automatique accepte encore 1 à 2 valeurs fausses
  sur 208 sur un jeu tenu à l'écart.
- **Des données manquantes** : certaines fiches n'ont pas toutes leurs
  caractéristiques, faute de source fiable. Le Builder les signale
  (`missing-data`) au lieu de trancher.
- **Le quota de l'API.** Quand AliExpress limite les appels, une partie des
  offres est relue le lendemain. Elle n'est plus affichée si elle n'a pas
  été relue pendant 7 jours.
- **Tests.** La couverture n'est pas mesurée. Les tests de concurrence
  PostgreSQL demandent une base locale et ne tournent pas en CI.
- **Règles de compatibilité.** Elles couvrent les contraintes électriques,
  mécaniques et vidéo listées plus haut. Le Builder additionne le poids,
  mais ne juge ni le rapport poussée/poids ni l'autonomie.

## Comment j'ai travaillé avec l'IA

J'ai utilisé des agents de code tout au long du projet, et ma façon de travailler avec eux a évolué.

Dans la première phase, en juillet 2026, j'ai mis en place les premières couches du moteur de compatibilité entre composants et une grande partie des requêtes à l'API AliExpress, en m'aidant de Codex. Cette base a posé un cadre stable pour la suite.

À partir d'août, j'ai confié une plus grande part du développement à Claude Code, en particulier la base de données des comptes utilisateurs et la correction des erreurs de la première phase. Une partie des commits porte sa cosignature, mais pas tous : ceux d'octobre et de novembre ont aussi été réalisés avec lui.

Ce changement m'a permis d'avancer beaucoup plus vite et de me concentrer sur les choix du projet : les règles de compatibilité, les priorités et ce qui part en production.

Pour garder la maîtrise, j'ai fixé des règles : aucune caractéristique publiée sans source, et aucune fiche, migration ou version du site mise en production sans ma validation. Seul le rafraîchissement quotidien des offres est automatique. Des audits réguliers complètent ma relecture. Ils ont rattrapé des erreurs, y compris dans des offres que j'avais moi-même validées : une antenne SMA sur une fiche MMCX, ou un contrôleur de vol vendu seul à la place de la stack complète.

## Licence

Le code est publié sous [licence MIT](LICENSE). **La marque ByFPV, le logo
et les données du catalogue** (fiches, caractéristiques relues, offres) ne
sont pas couverts par cette licence.
