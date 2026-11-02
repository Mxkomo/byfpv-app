# Refonte des filtres, catalogue et Builder groupés par familles — conception

2026-11-02. Conception seulement : aucun code du site n'est modifié.
Maquettes : `docs/design/filters-2026-11-02/index.html` (pages HTML
interactives, données réelles de la base locale) et captures dans
`docs/design/filters-2026-11-02/captures/`.

Les défauts relevés par l'utilisateur (« [à compléter] » dans la demande)
restent à ajouter. Les défauts ci-dessous viennent de l'audit du code et des
captures de l'existant (`captures/existant-*.png`).

## 1. Audit de l'existant

| | `/components` | `/builder/catalog` | `/builder/select/<cat>` (12 catégories) | `/builder/select/fc-esc-stack` | `/builder/compare` |
|---|---|---|---|---|---|
| Fichier | `components/page.tsx` (serveur) | `catalog/builder-catalog-page.tsx` (client) | `select/component-selection-page.tsx` (client) | `select/fc-esc-stack/stack-selection-page.tsx` | `compare/builder-component-comparison-page.tsx` |
| Recherche texte | non | oui (marque + modèle) | oui | non | — |
| Filtres | **aucun** | catégorie + état (compatible / incompatible / sélectionné) | pastilles par caractéristique (`component-selection-filters.ts`), plages (KV, latence) | entraxe, cellules | — (panier de comparaison) |
| Tri | aucun (ordre alphabétique du modèle) | nom, prix, poids | **aucun** | aucun | — |
| Prix / marque / offre disponible en filtre | non | non | non | non | — |
| Familles | non | non | non | non | — |
| Validation | — | bouton « Appliquer les filtres » (formulaire) | immédiate | immédiate | — |
| État dans l'URL | — | `q`, `category`, `sort`, `status` via `router.replace` | filtres via `history.replaceState` ; **recherche hors URL** | filtres via `replaceState` | sélection dans l'URL |
| Retour arrière | — | **ne revient pas sur le filtre précédent** (replace) | **idem** | **idem** | — |
| Mobile | 14 sections empilées, 241 cartes sur une page | 4 champs empilés + 2 boutons avant le premier résultat | bloc de filtres complet avant le premier résultat (≈ 2 écrans pour les antennes) | idem | — |
| Performance | rendu serveur de 241 cartes, 14 requêtes de catalogue | tous les catalogues + compatibilité de 232 fiches calculée côté client | une catégorie, côté client | côté client | — |

### Incohérences et défauts relevés

1. **Trois modèles de carte différents** (`CatalogComponentCard`, `CatalogCard` du
   catalogue Builder, `ComponentCard` de sélection) : image, prix, boutons et
   statut placés différemment ; le catalogue Builder garde un style clair
   (`bg-white`, `zinc`) remappé en sombre, avec des zones d'image blanches.
2. **Trois logiques de filtre** : rien sur `/components`, un formulaire à
   valider sur `/builder/catalog`, des pastilles immédiates dans la sélection.
   Les noms de paramètres diffèrent (`category`/`status` d'un côté, clés de
   spec comme `connector` de l'autre).
3. **Valeurs brutes non normalisées** dans les pastilles : la bande des
   antennes affiche 17 valeurs (`5.3-6.2 GHz` deux fois, l'une avec un tiret
   demi-cadratin ; `5.8 GHz` et `5.8GHz` ; `5.5-6 GHz` et `5.5-6.0 GHz`).
   `LHCP/RHCP` est une valeur à part au lieu de compter pour LHCP et RHCP.
   Même chose ailleurs : connecteur `u.FL` / `U.FL` côté VTX.
4. **Pas de comptes** sur les pastilles et pas de pastilles des filtres actifs.
   Le résumé « 68 options visibles » est en double avec « 68 résultats ».
5. **Libellés FR codés en dur** : `formatBooleanLabel` renvoie « Oui » / « Non »
   en anglais aussi (`component-selection-filters.ts`) ; `buildFilterBarFilters`
   a « Non renseigné » par défaut.
6. **Incompatibles mêlés aux compatibles** dans l'ordre alphabétique. Sans
   prérequis (pas d'émetteur choisi), toutes les antennes sont marquées
   « Incompatible » alors qu'aucune ne l'est réellement.
7. **Pas de famille** : les 40 antennes en famille (17 familles) apparaissent
   en lignes séparées — « Cherry2 Y-Type » quatre fois, « AXII 2 » quatre fois.
8. Les pastilles sont des `button aria-pressed`, sans compte ; les plages
   n'ont ni validation ni délai ; le compte de résultats n'est pas annoncé
   aux lecteurs d'écran sur les pages de sélection.
9. La page des stacks écrit encore l'URL depuis l'intérieur de l'updater
   `setFilterValues` (le défaut déjà corrigé dans la page de sélection).
10. `select/frame-selection-page.tsx` n'est plus importé nulle part (code mort).
11. Comptes différents : 241 sur `/components` (232 composants + 9 stacks), 232
    sur `/builder/catalog`. Logique, mais rien ne l'explique à l'écran.
12. Popularité : **aucune donnée** aujourd'hui (pas de journal des clics sur
    `/out/offer`, configurations publiques trop peu nombreuses). Le tri
    « popularité » n'est donc pas proposé tant qu'il n'y a pas de mesure.

## 2. Proposition : une seule logique de filtres

### Principe

Un module pur et testé (`src/features/catalog-filters/`) décrit, par
catégorie, les filtres utiles, la normalisation des valeurs, la
correspondance par variante et le tri. Trois pages s'en servent avec les mêmes
composants d'interface (panneau, pastilles, barre de tri, carte).

### Filtres par catégorie (valeurs dérivées des specs, jamais inventées)

| Catégorie | Filtres propres | Communs |
|---|---|---|
| Antenne vidéo | bande (1,3 / 2,4 / 4,9 / 5,8 GHz, dérivée de la plage), connecteur, polarisation (LHCP/RHCP compte pour les deux), longueur (courte ≤ 60 / moyenne / longue > 100 mm) | prix, marque, offre disponible, recherche |
| Moteur | KV (plage), stator, batterie supportée (4S, 6S… à partir de min–max), entraxe | idem |
| Hélice | diamètre, pas, pales, matière, entraxe | idem |
| Batterie | cellules, capacité (plage), connecteur, C | idem |
| Frame | format, hélice max, entraxe stack, montage VTX numérique | idem |
| Stack / FC / ESC | entraxe, cellules, courant ESC, MCU, firmware | idem |
| VTX | puissance, connecteur antenne, bande | idem |
| Caméra | système vidéo, résolution, largeur | idem |
| Récepteur / GPS / buzzer / système numérique | protocole, bande ; boussole ; type, alimentation ; marque système, lunettes incluses | idem |

Un filtre n'est proposé que s'il a au moins deux valeurs dans la catégorie.
Une fiche sans la donnée apparaît dans « Non renseigné » ; elle n'est pas
exclue en silence. « Offre disponible » réutilise la règle du site (offre FR
chiffrée relue il y a moins de 7 jours).

### Lignes « famille »

- Une ligne par famille (ou par fiche seule).
- Une famille est retenue si **une même variante** satisfait tous les filtres
  actifs. Exemple vérifié dans la maquette : MMCX + LHCP ne retient pas le
  Lollipop 4 Plus, dont la variante MMCX n'existe qu'en RHCP.
- La carte affiche la variante retenue, son prix et son lien. Pour choisir
  cette variante, l'ordre est : la plus compatible (Builder), puis celle qui a
  une offre, puis la moins chère.
- Les autres variantes figurent en puces sur la carte : en grisé quand elles
  ne correspondent pas aux filtres, avec un point coloré de compatibilité dans
  le Builder. Un clic affiche cette variante sur la carte.
- Les comptes du panneau comptent des produits (familles), pas des variantes.
  Le résumé donne les deux : « 25 produits · 35 variantes ».

### Résultats

- Pastilles retirables pour chaque filtre actif. Après un retrait, le focus va
  à la pastille suivante. Un bouton « Tout effacer » est présent.
- Comptes disjonctifs : chaque option montre combien de produits il y aurait
  en l'ajoutant. Une option à 0 est grisée, sauf si elle est déjà cochée.
- Tri :
  - Catalogue : pertinence (avec offre d'abord), prix croissant, prix
    décroissant, nom.
  - Builder : compatibilité, puis le même tri à l'intérieur de chaque groupe.
- Pas de bouton « Appliquer » sur ordinateur : le filtre s'applique au clic.

### Mobile

- Une barre collante « Filtres (n) | Tri » s'affiche au-dessus des résultats,
  avec les pastilles en défilement horizontal.
- Les filtres s'ouvrent dans un panneau plein écran (dialogue modal), avec des
  sections repliables et un pied « Tout effacer | Voir 20 résultats » dont le
  compte suit les choix.
- Échap ferme le panneau et rend le focus au bouton.
- Les cartes passent en lignes compactes, image à gauche.

### État dans l'URL

- Les clés sont neutres et identiques en FR et en EN :
  - `q`, `sort`
  - un paramètre par filtre, valeurs en minuscules séparées par des virgules
    (`connector=mmcx,u.fl`, `pol=rhcp`, `band=5.8`)
  - `<clé>_min` / `<clé>_max` pour les plages (`price_max=20`, `kv_min=1800`)
  - `offer=1`
- Une case, une pastille ou un tri crée une entrée d'historique (`push`), donc
  le retour arrière défait le dernier filtre. La frappe (recherche, plages)
  remplace l'entrée (`replace`), avec un délai.
- Le serveur lit les mêmes paramètres pour rendre directement la page filtrée
  (partage, SEO, premier affichage sans attente).

### Builder

- Ordre des groupes :
  1. **Compatibles**.
  2. **À vérifier** (avertissement, adaptateur, donnée manquante).
  3. **Incompatibles**, en fin de liste, repliés par défaut, avec leur
     nombre et la raison sur chaque carte.
- Dans une famille, la variante compatible est proposée en premier : Cherry II
  affiche MMCX pour un VTX MMCX, les variantes SMA et U.FL sont marquées
  « adaptateur ».
- Le bouton « Choisir cette variante » enregistre l'id de la variante :
  aucun changement du format de sélection.
- Un bandeau de contexte rappelle la pièce qui conditionne la compatibilité
  (« Ton émetteur : TBS Unify Pro32 HV MMCX · MMCX · 5,8 GHz · Changer »).
- **Sans prérequis**, les options ne sont plus marquées « incompatible » :
  elles sont présentées sans verdict, avec le message « choisis d'abord un
  émetteur ». C'est une décision à valider (point 6 de l'audit).

### Accessibilité, FR/EN

- Les filtres sont des `fieldset` avec des cases à cocher natives, et le
  compte fait partie du libellé. Le tri est un `select` natif.
- Le compte de résultats est annoncé (`aria-live="polite"`). Un lien
  d'évitement « Aller aux résultats » est présent.
- Chaque pastille a un libellé « Retirer le filtre : Connecteur : MMCX ».
- Le groupe des incompatibles se déplie par un bouton `aria-expanded`.
- Un bouton désactivé dit pourquoi : la raison est affichée sur la carte.
- Le panneau mobile est un dialogue modal (focus piégé, Échap, retour du
  focus).
- Tous les libellés, y compris Oui/Non, Non renseigné et les tranches de
  longueur, passent par next-intl. Les nombres sont formatés selon la langue
  (5,8 GHz / 5.8 GHz). Les valeurs d'URL ne sont pas traduites.

## 3. Maquettes

Ouvrir `docs/design/filters-2026-11-02/index.html` dans un navigateur. Les
pages fonctionnent : filtres, pastilles, tri, URL simulée, retour arrière,
panneau mobile et choix d'une variante. Ajouter `?lang=en` pour l'anglais.

- `catalogue.html` : `/components/video-antenna`, et `?cat=motor` pour les
  moteurs (KV en plage, batterie supportée).
- `builder-antenne.html` : sélection d'antenne avec un VTX MMCX déjà choisi.

Les données sont les fiches actives de la base locale, sans les fiches de
démo. Les prix sont la meilleure offre FR locale, indicative et parfois
périmée. La règle de compatibilité de la maquette reprend celle du site
(bande qui couvre 5,8 GHz, connecteur identique, ou adaptateur pour
U.FL / MMCX / SMA / RP-SMA). Une largeur de 860 px ou moins donne la version
mobile.

## 4. Plan d'implémentation

Chaque étape fait l'objet d'un commit local, testé, puis vérifié dans le
navigateur en FR et en EN, sur ordinateur et sur mobile.

0. **Moteur de filtres pur** (`src/features/catalog-filters/`) : définitions
   par catégorie, normalisation (bandes, polarisation multiple, casse des
   connecteurs), lignes famille, correspondance par variante, comptes
   disjonctifs, tri, codec URL (zod), choix de la variante affichée. Tests
   unitaires, aucun changement visible.
1. **Composants d'interface communs** : `FilterPanel` (barre latérale et
   dialogue mobile), `ActiveFilterPills`, `ResultsToolbar`, `ListingCard`
   (famille, prix d'offre, statut optionnel). Messages FR/EN. Retrait des
   libellés codés en dur.
2. **Builder : pages de sélection** (12 catégories via la page générique,
   puis la page stacks) :
   - nouveau panneau, tri, groupes compatibles / à vérifier / incompatibles,
     lignes famille ;
   - recherche et filtres dans l'URL, avec `push` pour les filtres ;
   - correction de l'écriture d'URL de la page stacks ;
   - suppression de `frame-selection-page.tsx` ;
   - à décider : l'état sans prérequis.
3. **Catalogue public** :
   - `/components` devient une page d'accueil par catégorie (nombre de
     produits, prix minimum) ;
   - nouvelle route `/components/[category]` rendue côté serveur à partir des
     paramètres d'URL, puis interactive côté client (`generateStaticParams`
     sur les 14 catégories, métadonnées et hreflang par catégorie, sitemap) ;
   - le chargement ne lit qu'une catégorie à la fois, au lieu des 14.
4. **`/builder/catalog`** : redirection 308 vers `/components/<category>` en
   gardant `q` et le tri. La version avec la compatibilité de la
   configuration reste dans `/builder/select/<cat>`. À décider : redirection,
   ou conservation de la page sur le nouveau moteur.
5. **Nettoyage** : ancien `FilterBar`, `component-facet-filters.ts`,
   `component-selection-filters.ts`, chemins `revalidatePath("/builder/catalog")`.

### Ce qui change pour les liens existants

| Lien actuel | Après |
|---|---|
| `/components` | même URL, devient la page d'accueil des catégories (aucune ancre n'existait) |
| — | nouvelles URL `/components/<category>` (+ `/en/…`), ajoutées au sitemap |
| `/builder/select/<cat>?connector=MMCX` | accepté : les valeurs anciennes sont lues sans tenir compte de la casse (`MMCX` → `mmcx`), puis l'URL est réécrite (`replace`). `kv_min` / `kv_max` gardent leur nom |
| `/builder/select/video-antenna?frequency_band=5.8GHz` | les valeurs brutes de bande sont converties en bande normalisée (`band=5.8`) |
| `/builder/catalog?q=…&category=…&sort=price-asc&status=…` | 308 vers `/components/<category>?q=…&sort=price-asc` ; `status` est abandonné. Le lien du tableau de bord Builder pointe directement vers la nouvelle URL |
| Fiches `/builder/components/<cat>/<slug>`, pages famille | inchangées |
| Partages `/builder/result?build=…`, configurations sauvegardées | inchangés : la sélection reste un id de variante |

### Décisions à prendre avant l'étape 2

1. Les défauts que tu as remarqués, pour vérifier qu'ils sont couverts.
2. L'état sans prérequis dans le Builder : liste sans verdict, ou blocage
   avec un lien vers l'étape manquante.
3. Le sort de `/builder/catalog` : redirection, ou page conservée.
4. Les tranches de longueur d'antenne (≤ 60 / 61–100 / > 100 mm), ou une
   plage libre.
