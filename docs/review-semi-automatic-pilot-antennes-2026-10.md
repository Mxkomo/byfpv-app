# Second pilote de la revue semi-automatique — lot antennes (protocole)

Préparé le 2026-10-05. **En local uniquement, sans publication.** Il valide
les changements faits après le pilote moteurs
(`review-semi-automatic-pilot-2026-10.md`, « Résultats ») :

- une correction doit citer un texte présent dans une source enregistrée, ou
  dans une source ajoutée par URL (téléchargée en respectant robots.txt,
  enregistrée puis vérifiée comme les autres). Il n'y a plus de saisie « non
  vérifiée » en texte libre ;
- « Inconnu » est le bouton principal quand rien n'est prouvé, avec la touche
  **I** (premier champ sans décision). Un champ manquant ne bloque plus la
  validation : il passe seul en « Inconnu » ;
- après une erreur, la valeur, la citation, la source et l'URL saisies restent
  dans le formulaire.

## Le lot

- **Nom** : `pilote-antennes-2026-10`.
- **10 antennes absentes du catalogue**, pages des jeux d'évaluation (H01,
  H02, H20–H23, H51, N02, N05, N07). Deux fiches ont plusieurs sources : TBS
  5G8 Patch (2) et Foxeer Micro Lollipop (3).
- 3 champs par fiche : bande de fréquence, connecteur, polarisation.
- Import :
  `import-review-candidates.ts --batch pilote-antennes-2026-10 --ids H01a,H01b,H02a,H02b,H02c,H20,H21,H22,H23,H51,N02,N05,N07 --apply`
  (sorties du modèle en cache, aucun nouvel appel).
- État des 30 champs au départ :

| État | Champs |
|---|---:|
| Prouvés | 21 |
| Candidat non vérifié | 6 |
| Manquants | 3 |

- Une source est courte (N07, 195 caractères, sans image) ; aucune n'a sa
  description seulement en image (`short-sources.ts --batch pilote-antennes-2026-10`).
- Estimation du modèle recalibré (design §7.4) : **~22 s par fiche**, soit
  ~4 min pour le lot.

## Déroulé

1. Ouvrir http://localhost:3000/review/candidates?batch=pilote-antennes-2026-10
   (serveur `npm run dev`).
2. Pour chaque fiche :
   - cliquer **« Commencer la revue »** (le chronomètre démarre) ;
   - décider chaque champ prouvé ou candidat : Valider, Retenir un candidat
     (case de confirmation), Corriger, **Inconnu (touche I)** ou Non
     applicable ;
   - **ne chercher une valeur manquante que si elle est dans le texte d'une
     source**. Sinon : « Inconnu ». Pour une page qui l'énonce ailleurs, coller
     son URL dans « nouvelle source » ; l'outil la télécharge (10 à 20 s).
     Copier la citation **du texte enregistré** affiché, jamais de la page en
     ligne, d'une image ou d'une traduction ;
   - cliquer **« Valider la fiche »** (les champs manquants restés sans
     décision passent en « Inconnu ») ou **« Rejeter la fiche »**.

## Ce qui est mesuré

```bash
node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/pilot-report.ts --batch pilote-antennes-2026-10
```

| Question | Mesure | Le changement marche si… |
|---|---|---|
| Plus de valeur sans citation ? | corrections « vérifiées » / « confirmées à la main » ; leur citation est dans le texte d'une source | aucune correction hors source (garanti par l'écran) et accord avec la vérité terrain sur les corrections |
| « Inconnu » est-il simple ? | temps des décisions « inconnu » (journal), « Inconnu » automatiques | ~3 s ou moins par champ manquant |
| Moins de détours ? | décisions annulées (4 au pilote moteurs, sur 22 fiches) | 0 ou 1 |
| Le modèle tient-il ? | temps réel par fiche contre 22 s estimées | moyenne dans ±30 % |
| Justesse | accord avec `dataset.json` (vérité écrite avant tout appel modèle) | ≥ 29/30 ; chaque écart relu |
| Ajout de source par URL | sources « ajout-N », temps d'attente | utilisé si besoin ; une source ajoutée est enregistrée et vérifiée |

Les temps par geste (valider un champ prouvé, retenir un candidat, inconnu)
se relisent dans `private.review_candidate_events`, comme au §7.4 du design.

## Limites connues

- Un seul relecteur, et c'est le même qu'au premier pilote : il connaît
  maintenant l'outil, donc une partie du gain de temps viendra de l'habitude.
- 3 champs simples par fiche : ce pilote ne dit rien de la fiche complète.
- Pas encore de validation par lots ni de détection « description en image »
  (`source-pages-short-text-2026-10-05.md`).

## Résultats (2026-10-05)

Rapport : 10 fiches (9 validées, 1 rejetée sans motif), 34 s par fiche en
moyenne (22 s estimées), accord 24/27. Aucune correction juste (0/2), aucun
« Inconnu », aucune source ajoutée par URL. Les trois erreurs sont passées par
des failles de l'écran : la citation « d » confirmée à la main, « RHCP »
découpé de « Polarization：LHCP/RHCP » (vérifié), et la fréquence centrale
5100 retenue comme bande.

## Failles fermées et rejeu des erreurs

1. Une citation saisie à la main doit contenir un libellé et la valeur.
2. Sa ligne entière est relue (une ligne qui énonce plusieurs valeurs est
   refusée, même confirmée), puis les garde-fous du pipeline s'appliquent
   (code partagé : `src/server/spec-quote-verification`).
3. Le vocabulaire du champ est contrôlé partout, y compris pour retenir un
   candidat.
4. Le motif d'un rejet est obligatoire.
5. Sur un champ manquant, « Corriger » n'est proposé que si une ligne d'une
   source enregistrée énonce le champ ; sinon « Inconnu » ou « Ajouter une
   source par URL ».
6. La bande des antennes est une plage en MHz (`frequencyRangeMhz`), au format
   du moteur de compatibilité. Vérité terrain des 13 sources du pilote écrite
   en plage : H23 (4,9 GHz) passe de `null` à 4900-5300, H51 de `null` à
   5000-6000.

Rejeu sur un lot jetable (`rejeu-erreurs-2026-10-05`, mêmes fiches, importé
puis supprimé) :

```bash
node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/import-review-candidates.ts --batch rejeu-erreurs-2026-10-05 --ids H01a,H01b,H02a,H02b,H02c,H20,H21,H22,H23,H51,N02,N05,N07,H27,H25,H28,H26,N25,N26,H53,N22,H52,N21,H10a,H10b,H29 --apply
node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/replay-pilot-errors.ts --batch rejeu-erreurs-2026-10-05
```

- **Toutes les erreurs des deux pilotes sont refusées**, dans leur forme la plus
  permissive (case « confirmée » cochée) : les 13 corrections du pilote moteurs,
  « d », « RHCP » découpé, la ligne « LHCP/RHCP » entière, et 5100 (en
  candidat comme en correction).
- **Les 6 contrôles passent** : plage prouvée TBS 5700-5900, vraie bande de la
  Momoda2 4.9G (4900-5300), bande manquante de la mini Hammer V2 corrigée
  depuis sa ligne de source, Foxeer 5500-6000 plutôt que le « 5.8G » du titre,
  connecteur juste retenu (Flywoo), valeur prouvée de l'Axisflying.
- **Effet de bord** : la polarisation de la Cherry (rhcp, juste : c'est la
  variante cible) ne peut plus être retenue, parce que sa seule citation est
  la liste d'options « LHCP | RHCP ». Elle finit en « Inconnu ».
- **Dans le navigateur** (Firefox sans tête, vrais clics), 9/9 : pas de
  « Corriger » sur les champs manquants sans ligne de source, liste d'options
  refusée, candidat 5100 non retenable, 5100 saisi refusé (saisie conservée),
  4900-5300 accepté et vérifié, citation absente refusée sur un champ prouvé,
  rejet sans motif refusé par le serveur.
- Le rejeu a trouvé un défaut du point 6, corrigé (`b5ed404`) : une fréquence
  seule comprise dans la bande énoncée (« 4.9 GHz frequency ») était lue comme
  un conflit.

## Décision « variante cible » (2026-10-06)

Sur un axe de variante (polarisation, connecteur…), une ligne qui liste
plusieurs options reste refusée comme citation. En revanche, la valeur peut
être retenue par « Retenir … (variante de la fiche) » quand les **titres de
variantes structurés** de la source (JSON produit Shopify, enregistrés avec le
texte : colonne `variant_titles`, migration `20261006120000`) la fixent pour
la clé de variante de la fiche. Le relecteur ne choisit ni ne saisit la valeur.
Les sources qui fixent le champ doivent toutes s'accorder, et la valeur doit
égaler celle de la clé de la fiche quand elle en a une.

Rejeu (lot jetable `rejeu-erreurs-2026-10-06`) : **29/29**, aucune erreur
acceptée. La polarisation de la Cherry est récupérée (variantes « RHCP /
Standard », « RHCP / Extended »). Sont refusées : la Momoda2 4.9G (« Default
Title »), la bande (ce n'est pas un axe de variante) et la mini Hammer V2, par
prudence, parce qu'un de ses titres (« IPEX RHC 45mm ») ne se relit pas.
Vérifié au navigateur par un vrai clic. Les documents des deux pilotes
enregistrés avant la migration n'ont pas de titres de variantes : la décision
ne s'y applique qu'après réimport.
