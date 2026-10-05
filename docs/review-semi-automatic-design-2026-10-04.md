# /review semi-automatique — conception (sans implémentation)

2026-10-04. Suite des mesures du pipeline de densification :
- `densification-extraction-eval-100-2026-10-04.md` ;
- `densification-extraction-heldout2-2026-10-04.md`.

Le pipeline produit pour chaque composant des valeurs **prouvées par une
citation**, consolidées entre sources. Ce document décrit la file de revue
qui permet à un humain de les valider vite, champ par champ ou par lots,
**sans jamais valider une valeur sans voir d'où elle vient**.

---

## 1. Principes

1. **Chaque valeur affichée porte sa preuve** : la citation, surlignée dans
   son contexte, le domaine de la source, la date de collecte et le statut
   de vérification. Une valeur sans preuve est affichée comme telle.
2. **Ce que l'humain saisit passe par le même vérificateur.** Une correction
   exige une citation collée depuis le texte de la page (déjà téléchargé),
   relue par le parseur du champ. Une valeur venue d'une image ou d'un PDF
   reste possible, mais elle est marquée « non vérifiée par programme » et ne
   compte jamais comme prouvée.
3. **Le lot ne remplace pas le regard.** Une validation par lot ne porte que
   sur des champs déjà prouvés. Elle est conditionnée à l'ouverture complète
   d'un échantillon du lot (§5).
4. **La publication reste celle d'aujourd'hui** : les services de publication
   existants, les garde-fous qualité et le journal d'événements. Rien ne
   publie sans passer par eux.

## 2. Point de départ : la file actuelle

D'après le code au 2026-10-04 :

- **Liste** `src/app/review/page.tsx` :
  - au plus 50 produits (`REVIEW_QUEUE_LIMIT`), sans pagination ;
  - onglets de statut pending / approved / rejected ;
  - une carte par annonce AliExpress.
- **Fiche** `src/app/review/[providerProductId]/page.tsx`, dans l'ordre :
  1. résolution de variante ;
  2. « Préparation technique » : un formulaire par catégorie, un `<input>`
     par champ, plus la case obligatoire `confirmSpecifications` ;
  3. panneau « Specs extraites » en lecture seule ;
  4. historique ;
  5. action de revue (catégorie, approuver / rejeter) ;
  6. lien vers `/review/[id]/publication`.
- **Preuve affichée** : seul le formulaire frame montre, par champ, la
  preuve automatique de l'extracteur de titre (« Preuve automatique
  (confiance) : … »). Les autres formulaires n'en montrent aucune.
- **Enregistrement** : `saveProviderProductStructuredSpecSource` →
  `private.provider_product_structured_spec_sources` (+ `…_events`).
  - `createdBy` vaut `review-manual-spec-edit` pour le frame, `null`
    ailleurs.
  - Une source `review-manual-*` n'est jamais écrasée par l'ingestion.
- **Accès** : `PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1` et une base locale
  uniquement. Pas de compte utilisateur.

La nouvelle file **étend** ce flux. Elle ajoute un « candidat » (le produit
cible, éventuellement multi-sources) et, pour chaque champ, des
« affirmations » prouvées.

## 3. Modèle de données (ajouts, schéma `private`)

| Table | Contenu |
|---|---|
| `source_documents` | `id`, `url`, `domain`, `kind` (shopify / html / aliexpress), `status`, `text` normalisé, `text_sha256`, `fetched_at`, `shopify_variants` jsonb |
| `component_candidates` | `id`, `category`, identité de la cible (`brand`, `model`, `configuration`, `version`, `variant_key` jsonb), `catalog_component_id` (si mise à jour d'une fiche existante), `provider_product_id` (offre AliExpress rattachée), `status` (new / in-review / validated / rejected / published) |
| `candidate_sources` | `candidate_id`, `source_document_id`, `target_variant` (titre Shopify), `role` (manufacturer / retailer) |
| `spec_claims` | une affirmation par (candidat, source, champ) : `value`, `quote`, `quote_start`/`quote_end` (offsets dans `text`), `quote_line`, `verdict` (accepted / rejected), `reason` (quote-not-found, recompute-failed, other-object…), `model`, `prompt_version`, `verifier_version` |
| `candidate_fields` | consolidation par (candidat, champ) : `status` (proved-manufacturer, proved-2-sources, proved-1, conflict, missing, not-applicable), `value`, `claim_ids`, puis la décision humaine : `decision` (accepted / corrected / unknown / not-applicable), `decided_value`, `decided_by`, `decided_at`, `human_quote`, `human_source_document_id` |
| `structured_spec_source_evidence` | lien entre une valeur publiée et sa preuve : `structured_spec_source_id`, `field`, `claim_id` ou `candidate_field_id` |

- La décision humaine produit une structured spec source avec
  `createdBy = 'review-semi-auto:v1'`.
  - **Préfixe à valider** : il doit lui aussi protéger la source contre
    l'écrasement par l'ingestion, comme `review-manual-*`. Il faut donc
    étendre la règle actuelle.
- Chaque décision est un événement : les tables d'événements existantes sont
  réutilisées, avec un type `field-decision` et un type `batch-decision`.

## 4. Écrans

### 4.1 File (`/review/candidates`)

- **Pagination par curseur.** Elle supprime le plafond de 50, qui deviendrait
  bloquant à 1 000 composants.
- **Regroupement par catégorie et par motif.** Le motif est calculé à partir
  des statuts des champs :

| Motif | Condition | Ce que fait l'humain |
|---|---|---|
| **Prêt** | tous les champs de compatibilité `proved-manufacturer` ou `proved-2-sources`, aucun conflit, page valide | validation par lot possible (§5) |
| **1–2 champs à trancher** | un ou deux champs `proved-1`, `missing`, ou candidat rejeté | fiche ouverte, champs concernés seulement |
| **Conflit** | au moins un champ en `conflict` | choix entre candidats, citations côte à côte |
| **Variante** | axe de variante non résolu (plusieurs variantes Shopify possibles) | choix de la variante, puis recalcul |
| **Source douteuse** | page invalide, page vide (specs en images), une seule source revendeur | chercher une autre source, ou rejeter |

- **Colonnes** : identité, catégorie, nombre de sources (badge « fabricant »),
  champs prouvés / à trancher, offre AliExpress rattachée (score), âge de la
  collecte.

### 4.2 Fiche candidate (`/review/candidates/[id]`)

- **En-tête** :
  - identité de la cible ;
  - image (selon la politique d'image du rapport de conception) ;
  - sources avec domaine, rôle, date de collecte et lien direct ;
  - variante retenue par source ;
  - offre AliExpress proposée.
- **Corps : un tableau, une ligne par champ du schéma de la catégorie.**
  L'ordre est : champs de compatibilité d'abord, puis secondaires.

| Colonne | Contenu |
|---|---|
| Champ | libellé FR, aide courte |
| Valeur | valeur consolidée, ou vide |
| Statut | puce : « prouvé — fabricant », « prouvé — 2 sources », « 1 source », « candidat rejeté : *raison* », « conflit », « manquant », « non applicable » |
| Preuve | la citation **surlignée** (`<mark>`) dans ±100 caractères de contexte, par source ; un lien « voir sur la page » (fragment de texte `#:~:text=` quand le navigateur le permet) ; la raison en clair quand l'affirmation a été rejetée (« la citation énonce plusieurs valeurs », « la ligne parle de l'antenne fournie »…) |
| Action | **✓ Valider**, **✎ Corriger**, **∅ Inconnu**, **N/A**, ou choisir un candidat (en cas de conflit) |

- **Corriger** ouvre un champ « valeur » et un champ « citation » :
  - la citation est cherchée dans le texte de la source choisie ;
  - le parseur du champ la relit ;
  - si la valeur ne se recalcule pas, l'écran le dit et propose « citation
    non relue — enregistrer comme non vérifiée » ;
  - une valeur non vérifiée n'est jamais comptée comme prouvée.
- **Candidat rejeté** : sur le jeu tenu à l'écart, il y en a 0,6 par fiche.
  Le modèle avait souvent raison et seul le parseur ne relisait pas la
  citation (§7). L'écran montre la valeur et la citation avec la raison du
  rejet. **Valider** demande une confirmation explicite : « la citation dit
  bien X pour cette cible ».
- **Clavier** : `j`/`k` champ suivant ou précédent, `a` valider, `e`
  corriger, `n` inconnu, `x` non applicable, `Entrée` fiche suivante du même
  motif.
- **Validation de la fiche** possible seulement quand chaque champ de
  compatibilité a une décision. Les champs secondaires peuvent rester
  « inconnu ». La validation enregistre la structured spec source et ouvre
  la publication existante.

### 4.3 Champ par champ, sur plusieurs fiches

Vue « un champ, N fiches » : par exemple « tous les `cameraWidthsMm` à
trancher des frames de ce lot ». Une ligne par fiche, avec la citation
surlignée. Utile pour les champs dont la forme d'écriture varie peu.

## 5. Validation par lot

- **Seulement le motif « Prêt »**, et seulement les champs déjà prouvés. Un
  lot ne peut jamais :
  - écrire une valeur `proved-1` ;
  - trancher un conflit ;
  - valider une correction humaine.
- **Échantillon obligatoire.** Avant de valider un lot de N fiches, l'écran
  impose d'en ouvrir `max(1, ⌈N/10⌉)`, tirées au hasard, et de les valider
  champ par champ. Si une seule valeur de l'échantillon est corrigée, le lot
  est refusé et repasse en revue unitaire.

  C'est l'échantillonnage du rapport de conception (§3.6), placé avant la
  publication plutôt qu'après.
- **Résumé avant validation** : nombre de fiches, champs écrits, sources
  utilisées (dont fabricant), et liste des valeurs qui changent une fiche
  existante, en diff.
- **Taille maximale** : 25 fiches par lot. Au-delà, le lot est découpé.

## 6. Cas particuliers

- **Fiche existante** (mise à jour d'un composant du catalogue) :
  - l'écran montre la valeur actuelle à côté de la valeur prouvée ;
  - un désaccord est toujours traité champ par champ, jamais par lot. C'est
    le cas du Kakute H7 V1.5 (gyro) ou du Master 5 V2 (hélice max) ;
  - la fiche existante n'est modifiée que si la nouvelle preuve porte sur la
    même version (contrôle de l'audit du 2026-10-04).
- **Page modifiée depuis la collecte** : quand le `text_sha256` change au
  rafraîchissement, les affirmations de cette source repassent en « à
  revérifier ».
- **Specs en images** (30 % des pages fabricant du premier jeu tenu à
  l'écart) : motif « Source douteuse ». La fiche propose d'ajouter une
  seconde source, avec une URL saisie et une collecte polie à la demande.
- **Variantes** :
  - l'axe de variante est tranché en premier ;
  - changer de variante recalcule la consolidation ;
  - une offre AliExpress multi-variantes n'est rattachée qu'en `variant`.

## 7. Temps de revue estimé

### 7.1 Ce que voit le relecteur, mesuré

Opus 5.5, vérificateur complet, passage 1. Les champs couverts par le
prototype sont 4,7 à 4,8 par fiche. Par fiche :

| État d'un champ | Jeu tenu à l'écart (67 sources) | Jeu ext69 |
|---|---:|---:|
| Prouvé : à confirmer d'un coup d'œil | 2,94 | 2,64 |
| Candidat rejeté avec citation juste : à lire et valider | 0,60 | 0,36 |
| Valeur présente sur la page mais non proposée : à chercher | 0,03 | 0,04 |
| Null correct : à confirmer « inconnu » | 1,03 | 1,48 |
| Candidat faux rejeté : à lire et écarter | 0,16 | 0,13 |
| Faux accepté (à attraper à l'échantillonnage) | 0,01 | 0 |

### 7.2 Hypothèses de durée (à mesurer en usage réel ; mesurées au §7.4)

- 30 s par fiche pour l'identité, l'image et la variante ;
- 3 s par champ prouvé ;
- 10 s par candidat rejeté (lire la citation surlignée et décider) ;
- 60 s par valeur à chercher soi-même ;
- 2 s par null confirmé ;
- 10 s par candidat faux à écarter.

### 7.3 Estimation

| Scénario | Par fiche | Pour 1 000 composants |
|---|---:|---:|
| **Champs du pipeline seulement**, champs secondaires non couverts laissés « inconnu » | **~50 s** en moyenne (médiane 46 s, 90ᵉ centile 63 s, max 136 s) | **~14 h** |
| Idem, en validant par lots les fiches « Prêt » | **~36 s** en moyenne pondérée. ~30 % des fiches sont « Prêt » (13 composants sur 44 dans le second jeu tenu à l'écart) et coûtent ~5 s chacune en moyenne, échantillon d'une sur dix compris. Les 70 % restants coûtent ~50 s | **~10 h** |
| **Fiche complète** : les ~6,5 champs du schéma que le pipeline ne couvre pas encore (poids, canaux, UART, BEC…) saisis à la main à ~25 s chacun, avec citation collée | **~3,5 min** | **~60 h** |

- À comparer avec le chemin « session SQL » actuel : environ 20 à 40 min par
  fiche (estimation du rapport de conception), soit **330 à 670 h** pour
  1 000 composants.
- Le gain vient surtout de trois choses :
  - la recherche de la source et de la citation est déjà faite ;
  - les valeurs prouvées se confirment d'un coup d'œil ;
  - les fiches « Prêt » partent par lots.
- **Le levier suivant est la couverture des champs secondaires.** Tant que le
  pipeline n'extrait que 3 à 7 champs par catégorie sur 8 à 14, la saisie
  manuelle domine le temps (scénario « fiche complète »).
- **Réserves** :
  - les durées unitaires sont des hypothèses et non des mesures ; à
    chronométrer sur les 50 premières fiches ;
  - les répartitions viennent de pages Shopify plutôt propres ; les pages
    HTML fabricant sont plus bruitées ;
  - le temps de rattachement de l'offre AliExpress n'est pas compté.

### 7.4 Recalibrage après le pilote moteurs (2026-10-05)

Mesuré sur `pilote-moteurs-2026-10` (22 fiches, 4 champs chacune, un seul
relecteur) : temps entre deux actions consécutives du journal
`review_candidate_events`, hors corrections appliquées après coup.

| Action | n | Médiane | Moyenne | Hypothèse §7.2 |
|---|---:|---:|---:|---:|
| Fixe par fiche (1re décision, lecture de l'en-tête comprise, + validation) | 21 | 3 + 1,3 s | 3,9 + 1,5 s | 30 s |
| Valider un champ prouvé | 56 | 2,5 s | 6 s | 3 s |
| Retenir un candidat rejeté | 15 | 4,7 s | 5,7 s | 10 s |
| Chercher et saisir une valeur manquante | 14 | 25 s | 33 s | 60 s |
| Confirmer « inconnu » | — | — | — | 2 s |
| Détour : décision annulée puis refaite | 4 | 3 s | 15 s (+ la décision annulée) | — |

- La moyenne réelle (60 s par fiche) dépasse l'ancienne estimation (46 s) à
  cause des **valeurs manquantes cherchées à la main** (33 s chacune au lieu de
  2 s pour « inconnu ») et de **trois détours** (Axisflying, Specter 1404,
  F40 Pro V : 380 s à eux trois). Les gestes unitaires sont plus rapides que
  prévu.
- « Inconnu » n'a pas de mesure propre : il a été cliqué une fois, puis annulé.
  Avec l'écran corrigé, un champ manquant passe seul en « Inconnu » à la
  validation, ou en un clic / une touche. On compte **3 s** (≈ un clic sur une
  valeur prouvée), à vérifier au second pilote.
- Ajouter une source par URL coûte en plus le téléchargement poli : 10 à 20 s
  d'attente (robots.txt, puis la page, à 10 s d'intervalle sur le même hôte).

**Modèle recalibré** (moyennes, pour sommer) : 5 s par fiche + 6 s par champ
prouvé + 6 s par candidat (juste ou faux) + 3 s par champ manquant laissé
« inconnu » + 33 s par valeur cherchée à la main (+ 15 s si la source est
ajoutée par URL).

| Scénario | Par fiche | Pour 1 000 composants |
|---|---:|---:|
| Lot pilote rejoué avec le modèle recalibré, manquants en « inconnu » (`pilot-report.ts`) | **~27 s** | — |
| Champs du pipeline seulement, répartition §7.1 (2,8 prouvés, 0,65 candidat, 1,25 null, 0,04 à chercher) | **~31 s** | **~8,5 h** |

Le scénario « fiche complète » (§7.3) reste dominé par la saisie manuelle des
champs secondaires, que le pilote ne mesure pas.

Réserves :
- un seul relecteur, une seule catégorie, 4 champs simples par fiche ;
- 2,5 s de médiane pour valider un champ prouvé, c'est un coup d'œil. Ici,
  56/56 étaient justes ; l'échantillonnage du §5 reste nécessaire pour
  attraper les faux acceptés.

## 8. Mise en œuvre proposée (non faite)

| # | Étape | Contenu | Effort |
|---|---|---|---|
| 1 | Données | tables du §3, migration, repository Postgres, tests | 1,5–2 j |
| 2 | Pipeline → tables | collecte, extraction (Batch), vérificateur, garde-fous et consolidation écrivent dans `source_documents`, `spec_claims` et `candidate_fields` (prototype actuel porté dans `src/server`) | 2–3 j |
| 3 | File | `/review/candidates`, pagination par curseur, motifs, filtres | 1–1,5 j |
| 4 | Fiche | tableau par champ, citations surlignées, actions, clavier, re-vérification des corrections | 2–3 j |
| 5 | Lots | sélection, échantillon obligatoire, résumé et diff, événements | 1–1,5 j |
| 6 | Publication | structured spec source `review-semi-auto:v1`, table de preuves, branchement sur les services existants, protection contre l'ingestion | 1–1,5 j |
| 7 | Mesure | chronométrage intégré (temps par fiche, par champ), tableau de bord de revue | 0,5 j |

**Total : ~10–13 jours.** Les étapes 1 et 2 sont un prérequis commun avec la
publication automatique du rapport de conception.

**Vérifications prévues** :
- tests unitaires du repository et du re-vérificateur de saisie ;
- vérification FR/EN dans un vrai navigateur, avec de vrais clics souris ;
- un lot d'essai de 10 fiches sur une base jetable avant toute écriture dans
  la vraie base locale.

## 9. Risques

- **Validation machinale des lots.** Atténuée par l'échantillon obligatoire,
  le refus du lot à la première correction, l'impossibilité de valider par
  lot autre chose que des champs prouvés, et le plafond de 25 fiches.
- **Citation juste, mais mauvais objet de la page.** C'est la classe d'erreur
  résiduelle mesurée (`frameFormat` sur une page qui se contredit). La fiche
  montre les autres mentions du même champ sur la page quand elles existent
  (« la page dit aussi : Deadcat Design »), pour que la contradiction soit
  visible.
- **Fatigue sur les champs « inconnu ».** Proposer « tout le reste inconnu »
  en une action pour les champs secondaires, jamais pour les champs de
  compatibilité.
- **Accès** : la file reste derrière le flag et la base locale. Une
  ouverture hors local supposerait une authentification, qui n'existe pas
  aujourd'hui.
