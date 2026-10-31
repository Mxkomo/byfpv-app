# Familles de produits — 2026-10-31

Une famille regroupe les variantes d'un même produit. Chaque variante reste
une fiche `components` (même UUID, même slug, mêmes specs, mêmes offres).

Axes de variante par catégorie (décision 2026-10-31) :

| Catégorie | Axes |
|---|---|
| Antenne vidéo | connecteur, polarisation, longueur |
| Moteur | KV, sens de rotation |
| Batterie | connecteur uniquement (une autre capacité = un autre produit) |

URL : page famille indexée (seule dans le sitemap) ; pages de variante
conservées, `canonical` vers la famille ; alias pour les slugs renommés.

## Étape 0 — nettoyage avant regroupement

Script : `scripts/cloud/catalog-cleanup-before-families-2026-10-31.sql`
(appliqué en local, **pas au cloud**). Aucune migration, indépendant du code,
idempotent (testé deux fois sur la stack jetable et sur la base locale).

État du cloud relu le 2026-10-31 (clé publique, lecture seule) : les fiches
concernées y sont dans le même état qu'en local. Le doublon TATTU retiré n'est
pas lisible avec la clé publique (seules les fiches actives le sont) : le
script le traite s'il existe et l'ignore sinon.

| Fiche | Action | Effet public |
|---|---|---|
| `DIATONE` (Roma F5 V2), `IFlight` (XING2 1750KV CW), `RUSHFPV` (Tiny Tank Nano, Rush Tank Solo) | marque normalisée en Diatone / iFlight / RushFPV | nom affiché ; slugs inchangés |
| `rushfpv-cherry-2` « Cherry II » | c'est la variante **SMA** (123 mm) de Cherry II MMCX / U.FL : modèle « Cherry II SMA », slug `rushfpv-cherry-2-sma` | l'ancien slug redirige (308) via alias |
| `iflight-xing2-2207-1750kv-2` | slug `iflight-xing2-2207-1750kv-cw` | alias |
| `geprc-peano-5-8ghz-90deg-mmcx` (polarisation inconnue) | doublon de `…-90deg-mmcx-rhcp` : son offre (annonce multi-variantes « 2PCS GEPRC Peano … LHCP / RHCP UFL / MMCX », affichée comme prix de l'annonce) passe sur la fiche RHCP ; fiche **retirée** (pas supprimée : des builds enregistrés peuvent avoir son id), slug d'archive `…-doublon-retire` | l'ancien slug redirige vers la RHCP |
| `tattu-r-line-3-6s-1300mah-120c` (déjà retirée le 2026-09-01) | son offre restante (même annonce que la fiche active) est supprimée ; slug d'archive ; alias vers `tattu-r-line-3-0-6s-1300mah-120c` | l'ancien slug redirige |

**Suppressions dans le cloud** : uniquement deux lignes d'offre — celle de la
Peano en doublon (après copie sur la fiche RHCP) et celle de la TATTU déjà
retirée. Aucune fiche n'est supprimée.

Le slug d'archive est nécessaire : un trigger
(`enforce_component_slug_alias_integrity`) interdit qu'un alias reprenne le
slug d'une fiche, même retirée.

Côté privé (local seulement) : la publication de la Peano en doublon
(`review_candidate_publications`) reste « publiée » avec l'ancien slug ;
c'est un historique, rien ne la relit pour l'affichage.

### Signalé, non modifié

- `iflight-xing2-2207-1750kv-cw` : axe de 3 mm et 4S minimum, alors que les
  deux autres XING2 2207 ont un axe de 5 mm et 6S ; l'annonce dit « arbre en
  alliage de titane de 5mm ». Probable erreur de saisie à relire — je ne la
  corrige pas sans source relue.
- Le sens de rotation des deux autres XING2 n'est sourcé nulle part : il reste
  inconnu (pas « CCW » par déduction).

## Étape 1 — schéma et rattachement (aucun changement visible)

**Migration** `supabase/migrations/20261031120000_add_component_families.sql`
(appliquée en local par psql, testée sur la stack jetable) :

- table `component_families` (catégorie, marque, nom, slug, description,
  image), lisible publiquement tant qu'elle a au moins une variante active ;
- `components.family_id` facultatif ; une clé étrangère composite
  (`family_id`, `category_id`) garantit que la famille est dans la catégorie
  de la variante ;
- **unicité de la combinaison d'axes** : index unique sur (`family_id`,
  `connector_type`, `polarization`, `antenna_length_mm`, `kv`,
  `rotation_direction`) lus dans les specs de la variante, `nulls not
  distinct`, variantes actives seulement. Les axes ne sont jamais recopiés
  ailleurs : ils ne peuvent pas contredire les specs. Une catégorie n'a que
  ses propres axes renseignés, les autres valent null sur tous ses membres ;
  deux batteries d'une même famille qui ne diffèrent que par la capacité sont
  donc refusées (décision : une autre capacité = un autre produit) ;
- un slug de famille, un slug de fiche et un alias ne peuvent jamais être
  égaux (même espace d'URL `/builder/components/<catégorie>/<slug>`) : trigger
  sur les familles, et les deux triggers existants étendus.

Additive : aucune colonne existante ne change, toutes les requêtes lisent des
colonnes explicites.

`rotation_direction` : aucune source ne donne aujourd'hui le sens de rotation
d'un moteur ; la clé est prête, le champ entrera dans le schéma moteur quand
une source le donnera.

**Rattachement** `scripts/cloud/attach-product-families-2026-10-31.sql`
(**à relire**) : liste explicite de 17 familles et de leurs membres. Une
famille n'est créée que si au moins deux membres sont actifs dans le
catalogue visé. En local : 17 familles, 41 variantes. Sur un catalogue comme
celui du cloud : 5 familles (Lollipop 4 Plus, Hammer Mini, XING2 2207,
Axii 2 avec 3 variantes, Cherry II) — les autres antennes n'y sont pas encore
publiées.

Écarté : `iflight-xing2-2207-1750kv-cw` (voir étape 0 : rotation non sourcée,
specs douteuses ; sans rotation, ce serait la même variante que la 1750KV).
Slug à relire : `foxeer-lollipop-4-plus` est pris par la variante SMA, la
famille prend `foxeer-lollipop-4-plus-5-8g`.

`scripts/export-catalog-snapshot.mjs` exporte aussi les familles (aucune tant
que le cloud n'a pas la migration).

### Ordre de déploiement (cloud)

1. Migration `20261031120000_add_component_families.sql` — avant le code de
   l'étape 2 (qui lit `family_id` et `component_families`) ; sans risque pour
   le code actuel, qui l'ignore.
2. `scripts/cloud/catalog-cleanup-before-families-2026-10-31.sql` (étape 0) —
   n'importe quand, mais avant 3.
3. `scripts/cloud/attach-product-families-2026-10-31.sql`, après relecture.
4. Code de l'étape 2.

## Étape 2 — page produit

Même route `/builder/components/<catégorie>/<slug>`, trois cas :

| URL | Affiche | canonical / hreflang | Sitemap |
|---|---|---|---|
| slug de famille | la famille, avec sa variante par défaut (la moins chère parmi celles qui ont un prix, sinon la première dans l'ordre des axes) | elle-même | oui |
| slug d'une variante | la famille, cette variante sélectionnée ; titre de la variante | **la famille** | non |
| fiche sans famille | inchangé | elle-même | oui |

- Sélecteur : une rangée par axe qui varie dans la famille (un axe à valeur
  unique n'est pas un choix). Chaque valeur est un lien vers la page de la
  variante qui garde les autres choix ; si cette combinaison n'existe pas, la
  valeur est **grisée** (bordure pointillée, info-bulle et texte lecteur
  d'écran nommant la variante affichée) et mène à la variante la plus proche.
  Rendu serveur, sans état client.
- Specs, prix, offres et compatibilité sont ceux de la variante affichée (la
  page existante, résolue sur la variante).
- En-tête : marque + nom de famille, puis le modèle de la variante.
- Image Open Graph d'un slug de famille : nom de famille, image d'une variante.
- Le chargeur (`load-component-families.ts`) ne fait jamais échouer une page :
  en cas d'erreur de lecture (base sans la migration), il ne renvoie aucune
  famille et tout s'affiche comme avant. Le sitemap lit les familles à part,
  pour la même raison.

Vérifié dans Firefox (clics réels, FR et EN) sur Axii 2 et XING2 : liens,
valeurs grisées vers la variante la plus proche, specs par variante ;
canonical/hreflang, redirections 308 des anciens slugs, sitemap (familles
présentes, variantes absentes).

Titres EN (corrigé le 2026-10-31) : le libellé de catégorie des métadonnées
(title, Open Graph, Twitter) vient de `Builder.categories` et non plus du
titre de route français. Vérifié sur une page de chaque catégorie, une stack,
une famille et une variante en anglais. Le français qui reste dans des
métadonnées EN vient des données du catalogue (modèles « Générique Buzzer actif
5V… », « GPS + boussole », descriptions des fiches de démo et de l'O4 Air Unit
Pro), pas des libellés.

Le Builder et le catalogue ne regroupent pas encore (étape suivante, avec la
refonte des filtres).

## Retrait de la XING2 1750KV CW (2026-10-31)

Script `scripts/cloud/withdraw-xing2-1750kv-cw-2026-10-31.sql` (appliqué en
local, pas au cloud ; idempotent, testé deux fois sur la stack jetable et en
local) : la fiche est retirée (slug d'archive
`iflight-xing2-2207-1750kv-cw-retire`) ; `iflight-xing2-2207-1750kv-cw` et
l'ancien alias `iflight-xing2-2207-1750kv-2` redirigent vers
`iflight-xing2-2207-1750kv`. Son offre (annonce 1005008743044210, 92,39 €,
nombre d'unités inconnu — probablement un lot) est supprimée, pas déplacée :
sur la 1750KV elle se lirait comme le prix d'un moteur seul.

Ordre : après le script de nettoyage de l'étape 0 ; aucune migration,
indépendant du code.
