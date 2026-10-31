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
