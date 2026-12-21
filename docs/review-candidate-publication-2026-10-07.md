# Publication revue → catalogue (antennes) — conception et mise en œuvre (2026-10-07)

**Local uniquement.** Le cloud n'est jamais écrit : le script prépare un fichier
SQL à appliquer à la main, après la migration publique qu'il liste.

## Ce qui est publié

- **Source** : les fiches **validées** d'un lot de revue (`private.review_candidates`).
- **Nom affiché** = marque + modèle court (`identity.model`, produit par
  `short-model.ts`) + connecteur + polarisation. Pas de couleur ni de
  « Antenna - ». Exemple : « TrueRC » + « Core 5.8GHz 85mm 90° MMCX RHCP ». Le
  slug est tiré du même nom (« 90° » → « 90deg »).
- **Spécifications** (schéma catalogue `VideoAntennaSpecificationsSchema`) :
  - `frequency_band` vient de la plage revue, au format lu par le moteur de
    compatibilité (`formatFrequencyBandFromMhz`) ;
  - `connector_type` et `polarization` viennent des valeurs revues ;
  - tous les autres champs restent `null`. Décision du 2026-10-07 :
    `antenna_type`, `gain_dbi` et `antenna_length_mm` deviennent nullables,
    comme impédance, VSWR et poids, plutôt que d'inventer une valeur. Aucun
    n'est utilisé par le moteur de compatibilité, et l'affichage montre
    « Non communiqué » ou omet la ligne.
- **Provenance** (contrat `review-candidate-provenance.ts`) : nouvelle colonne
  publique `components.specification_provenance` (migration
  `20261007130000`).
  - Valeur **sans source** → `{provenance: "unsourced", justification}`. Le
    site l'affiche avec le badge « non vérifiée », et le Builder la donne au
    moteur comme **manquante** (`withUnsourcedAsMissing`).
  - Valeur lue via un **erratum** → `{provenance: "erratum", erratumId,
    proofUrl, proofQuote}`. Elle est utilisable, avec le badge « erratum
    documenté » qui renvoie à la preuve.
  - Valeur prouvée ou confirmée : aucune entrée.
- **Lien fiche → composant** : `private.review_candidate_publications`
  (migration `20261007140000`) ; une fiche n'est jamais publiée deux fois.

## Garde-fous (`planReviewCandidatePublication`, testés)

1. **Fiche validée** uniquement, et catégorie antenne vidéo.
2. **Schéma** : bande, connecteur et polarisation obligatoires. Un champ revu
   « Inconnu » bloque la fiche.
3. **Cohérence** : une valeur gardée ne contredit pas la clé de variante de la
   fiche.
4. **Doublons** :
   - même slug qu'un composant existant ;
   - même antenne déjà au catalogue, avec la règle de famille de la
     découverte (`catalog-duplicates.ts`, partagée) : même marque, même
     connecteur, pas d'autre polarisation, et tous les mots de famille du
     modèle du catalogue présents ;
   - **dans le lot**, seul un nom identique compte : la règle de famille
     ignore les longueurs et aurait fusionné Core 85 mm / 125 mm, « Side
     Feed », « Long », « Straight ».
5. **Image** : l'image de la variante de la fiche (JSON produit Shopify,
   `image_id` de la variante), sinon l'image principale.
   - L'URL doit être en https sur un hôte autorisé par la CSP : liste unique
     `src/lib/catalog-image-hosts.ts`, lue aussi par `next.config.ts`.
   - Elle est vérifiée par une requête HEAD polie (robots.txt, 10 s par
     hôte) : 200 et un type `image/*`.

## Lot `lot-antennes-mmcx-2026-10` (publié en local le 2026-10-07)

`scripts/publish-review-batch.ts --batch lot-antennes-mmcx-2026-10 --skip L029 --apply` :

- **40 antennes publiées**, dont 9 bandes TrueRC avec la provenance
  « erratum ».
- **5 bloquées** :
  - 2 fiches rejetées (Maple Wireless, Cherry2 4.9G) ;
  - 2 polarisations « Inconnu » (Peano 90° LHCP, 4.9G Circular), le schéma
    exigeant la polarisation ;
  - la D-POLE (L029), écartée à la demande : le relecteur la repasse en
    « Inconnu ».
- **SQL cloud** : remplacé le 2026-10-08 par
  `scripts/cloud/catalog-2026-10-08.sql` (`scripts/export-catalog-cloud-sql.ts`),
  qui reprend les noms finis, les 2 antennes publiées sans polarisation et les
  offres validées. Ordre et vérifications : check-list de déploiement du
  2026-10-08 (modèle : `docs/deploy-checklist-template.md`).

**Suite du 2026-10-08** :
- polarisation nullable : Peano 90° et 4.9G Circular publiées sans
  polarisation, affichée « Non communiqué ». La D-POLE reste écartée tant que
  sa polarisation n'est pas repassée en « Inconnu » ;
- les antennes déjà publiées depuis le même lot ne comptent plus comme doublons
  « de famille » : seul un nom identique compte entre elles.

## Vérification au navigateur (Firefox sans tête, vrais clics, en français)

- Catalogue (`/components`) : les antennes publiées apparaissent avec leur
  image et leur nom court.
- Fiche détail : la bande d'une TrueRC Core porte le badge « erratum
  documenté ».
- Builder : configuration complète avec un VTX **MMCX** (Foxeer Reaper
  Extreme 2.5W), puis l'étape antenne :
  - antennes MMCX (XILO AXII, Cherry MMCX-JW, TBS Airscrew, TrueRC CORE dont
    la bande vient de l'erratum) → **Compatible**, « Le VTX et l'antenne
    vidéo utilisent la bande 5.8GHz et le connecteur MMCX » ;
  - antennes SMA et U.FL (Pagoda 2 SMA, Mamba Ultras U.FL) →
    **Incompatible**, « Le connecteur d'antenne du VTX (MMCX) diffère du
    connecteur de l'antenne vidéo ».
- Valeur sans source → « données manquantes » : couvert par un test unitaire
  avec le vrai moteur (aucune n'est publiée dans ce lot).

## Limites connues

- ~~Casse des titres de boutique, « Flyfish » pour Flyfish RC~~ : finis le
  2026-10-08 par `catalog-naming.ts` (nom propre de la marque, casse
  majoritaire des autres noms de la marque, « 90° », « GHz »), appliqué aux
  40 antennes par `scripts/finish-published-names.ts` (10 noms changés).
- Pas encore de bouton de publication dans l'écran de revue : le script fait
  la publication.

## Rattachement des offres AliExpress (annonces)

L'accès SKU de l'API affiliée n'est pas accordé : une offre est rattachée **au
niveau de l'annonce** (`component_market_offers.offer_scope = 'listing'`,
marché FR, EUR) et affichée « Prix de l'annonce ».

- **Recherche** (`scripts/match-antenna-offers.ts --batch … [--apply] [--keep 3]`) :
  API affiliée, mots-clés du plus précis au plus large (nom complet, puis
  marque + mots de famille, puis + « antenna »), 1 s entre deux appels. Local
  uniquement ; simulation sans `--apply`.
- **Score** (`src/server/offer-matching/antenna-offer-matching.ts`, testé), sur
  le titre de l'annonce :
  - marque obligatoire ;
  - famille : part des mots de famille du modèle présents (0,5). Un mot collé
    suivi d'un chiffre ne compte pas (« Cherry2 » n'est pas « Cherry ») ;
  - connecteur : seul 0,25 ; parmi d'autres ou absent 0,1 ; un autre
    seulement → écartée ;
  - polarisation : même règle ;
  - écartées aussi : bande annoncée incompatible (« Cherry II 4.9G »),
    émetteur (puissance en W/mW dans le titre), combo/kit/bundle.
- **Décision** :
  - **automatique** seulement si l'annonce nomme exactement l'antenne (tous
    les mots de famille, connecteur seul, polarisation seule, bande
    compatible ou absente, pas d'autre génération « II », « V2 ») et score ≥ 0,85 ;
  - **à valider** à partir de 0,55 (annonce multi-variantes, par exemple) ;
  - sinon écartée.
- **Stockage** : `private.component_offer_matches` (migration
  `20261007150000`), décision `auto | to-validate`, statut
  `pending | accepted | rejected`. Valider insère l'offre (sans écraser une
  offre existante) et marque le rapprochement accepté.
- **Écran de validation** : `/review/offers` (même accès que `/review`) —
  compteurs, puis par antenne les annonces proposées avec titre, détail du
  score, prix, et boutons Valider / Rejeter.

### Résultat pour `lot-antennes-mmcx-2026-10` (2026-10-07)

- **3 rattachements automatiques** : Diatone Mamba Ultras U.FL RHCP, XILO AXII
  RHCP (×2).
- **38 rapprochements à valider**.
- **22 antennes sans annonce** retenue.
- Vérifié au navigateur (vrais clics) : valider une proposition fait passer
  les compteurs de 38/0 à 37/1, et la fiche de l'antenne affiche « Prix de
  l'annonce 86,39 € ». La XILO AXII (auto) affiche « Prix de l'annonce
  17,99 € ». La proposition de test a ensuite été remise en attente : la file
  est intacte (38 à valider, 3 automatiques).
- Aucune offre n'est écrite dans le cloud.
