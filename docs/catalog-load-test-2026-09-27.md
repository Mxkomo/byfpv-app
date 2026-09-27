# Test de charge du catalogue — 2026-09-27

Étape 0 de `component-scale-pipeline-design.md` : vérifier que le site tient
1 000 composants et 3 000 offres **avant** toute densification du catalogue.

## Protocole

- Base **jetable** : une seconde pile Supabase locale (`byfpv-loadtest`, API
  :55421, DB :55422), montée à côté de la base locale habituelle sans la
  toucher. `max_rows = 1000`, comme la valeur par défaut de Supabase.
- Jeu synthétique : 1 000 composants actifs, clonés à partir de fiches réelles
  (spécifications valides, 13 catégories), 3 000 offres FR en EUR (3 par
  composant) et 9 stacks FC + ESC avec leurs offres.
- Application : build de production (`next build --webpack` puis
  `next start`). « Avant » = commit `be57cbf`, « après » = commit `27a767e`.
- Chaque page : une requête pour compter les appels PostgREST (d'après les
  logs de la passerelle Kong), puis la médiane de 3 requêtes à chaud.
- Reproductible :

  ```bash
  scripts/load-test/setup-disposable-db.sh <dossier-jetable>   # 1000 composants, 3000 offres
  set -a; . <dossier-jetable>/loadtest.env; set +a
  npx next build --webpack && npx next start -p 3124
  scripts/load-test/measure.sh apres
  npx supabase stop --workdir <dossier-jetable> --no-backup
  ```

  Le script du dépôt part de `supabase/seed.sql` (72 composants de démo) au
  lieu des 192 fiches réelles. Il ne crée donc pas de stacks, mais le reste
  des résultats est identique (vérifié : 200 partout, 8 requêtes par page
  Builder, 1 000 offres livrées).

## Constat « avant »

- **Tous les prix disparaissent.** La lecture des offres renvoie 1 000
  lignes sur 3 000 (troncature PostgREST silencieuse). Le `.in("id", …)` qui
  suit contient 1 000 UUID, soit une URL d'environ 37 Ko : Kong répond
  **HTTP 414**. L'erreur est avalée par les `try/catch` des pages, et
  **rien n'apparaît dans les logs du serveur Next**.
- Le catalogue est sérialisé **deux fois** dans chaque page Builder (layout +
  page) : 282 occurrences d'un champ propre aux 141 antennes.
- 33 requêtes PostgREST par page Builder, 34 pour `/components`. La
  mémoïsation automatique de `fetch` par Next dédupliquait déjà les appels
  identiques du layout et de la page. Le chiffre de « ~60 » avancé dans le
  rapport de conception était donc surestimé.

## Résultats

| Page | HTML | gzip | Médiane | Requêtes PostgREST | Offres livrées |
|---|---|---|---|---|---|
| `/` | 126 → 127 Ko | 26 → 26 Ko | 33 → 76 ms | 8 → 8 | — |
| `/components` | 6 188 → 6 384 Ko | 185 → 195 Ko | 151 → 234 ms | 34 → 9 | prix : 0 → 2 018 « € » |
| `/builder` | 1 401 → 1 262 Ko | 131 → 136 Ko | 49 → 65 ms | 33 → 8 | 0 → 1 009 |
| `/en/builder` | 1 395 → 1 256 Ko | 130 → 134 Ko | 41 → 80 ms | 33 → 8 | 0 → 1 009 |
| `/builder/select/motor` | 1 409 → 1 264 Ko | 133 → 136 Ko | 51 → 83 ms | 33 → 8 | 0 → 1 009 |
| `/builder/select/fc-esc-stack` | 1 408 → 1 263 Ko | 132 → 136 Ko | 45 → 82 ms | 33 → 8 | 0 → 1 009 |
| `/builder/catalog` | 1 408 → 1 263 Ko | 133 → 136 Ko | 53 → 79 ms | 33 → 8 | 0 → 1 009 |
| `/builder/result` | 1 402 → 1 262 Ko | 131 → 135 Ko | 47 → 68 ms | 33 → 8 | 0 → 1 009 |
| `/builder/compare` | 1 407 → 1 262 Ko | 132 → 136 Ko | 42 → 86 ms | 33 → 8 | 0 → 1 009 |
| `/builder/saved` | 1 408 → 1 263 Ko | 133 → 136 Ko | 53 → 71 ms | 33 → 8 | 0 → 1 009 |
| fiche moteur | 1 423 → 780 Ko | 135 → 82 Ko | 51 → 73 ms | 36 → 10 | — |
| fiche stack | 767 → 774 Ko | 80 → 81 Ko | 64 → 83 ms | 37 → 11 | — |

« Offres livrées » : meilleures offres transmises au client (1 000
composants + 9 stacks) ; les prix du Builder sont rendus côté client.

Vérifié en navigateur (Firefox headless, vrais clics, FR et EN) :

- `/builder/catalog` affiche 1 000 prix pour 1 000 composants ;
- les 86 cartes moteur ont chacune leur prix, y compris la dernière de la
  liste (sa seule offre est dans la 3ᵉ page) ;
- un clic réel sur « Sélectionner » enregistre le cadre, et son prix
  apparaît dans le tableau de bord ;
- les fiches détail affichent leur tableau d'offres ;
- aucune erreur console (hors script Vercel Analytics, absent en local).

## Lecture honnête des chiffres

- **Poids** : les pages Builder baissent de ~10 % en HTML brut **tout en
  transportant désormais 1 009 offres** qui n'arrivaient plus du tout avant.
  En gzip, elles sont stables (+3 %). La fiche composant baisse de 45 %.
- **Temps** : les médianes montent de 15 à 40 ms. Ce n'est pas une
  régression : « avant », la lecture des offres échouait en 414 après une
  seule page, donc la page faisait moins de travail et affichait zéro prix.
  « Après », 3 000 offres sont lues (3 pages séquentielles) et validées.
  Avec la latence du cloud, chaque page séquentielle coûte en plus un
  aller-retour.
- **`/components`** reste à 6,4 Mo de HTML (195 Ko gzip) : la page rend
  toutes les cartes côté serveur. Ce n'était pas dans le périmètre de cette
  étape ; il faudra une pagination ou des onglets par catégorie.

## Pistes suivantes (non faites)

1. `/components` : pagination ou chargement par catégorie (6,4 Mo de HTML).
2. Offres : calculer la meilleure offre par cible côté base (vue SQL). On
   lirait 1 000 lignes au lieu de 3 000 et on éviterait la validation Zod de
   2 000 lignes inutiles.
3. `fetchAllRows` : lancer les pages 2 à N en parallèle une fois le `count`
   connu (un seul aller-retour séquentiel au lieu de N sur le cloud).
4. Payload Builder : ne transmettre au client que les champs utiles à la
   compatibilité et aux cartes (la description notamment), et charger la
   fiche détail à l'unité.
5. `supabase/seed.sql` est en retard sur le schéma. Ses frames de démo n'ont
   pas `digital_vtx_mount_patterns_mm`, que la migration `20260907120000`
   n'a ajouté qu'aux lignes existantes, alors que le seed s'exécute après
   les migrations. Un `supabase db reset` sur base neuve donne donc un
   Builder en erreur 500. Par ailleurs, la migration de données
   `20260901140000` ne rejoue pas sur une base vide. Le script de test
   contourne les deux ; à corriger à part.
