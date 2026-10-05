# Pilote de la revue semi-automatique — lot moteurs (protocole)

Préparé le 2026-10-04. **En local uniquement, sans publication.**

## Le lot

- **Nom** : `pilote-moteurs-2026-10`.
- **22 moteurs absents du catalogue**, pages vues dans les jeux d'évaluation
  (N20–N31, H10, H11, H24–H29, H52, H53). Deux d'entre eux ont deux sources
  (T-Motor F40 Pro V, GEPRC SpeedX2 2809).
- 4 champs par fiche : KV, diamètre et hauteur du stator, diamètre de l'arbre.
  Ce sont les champs que le pipeline extrait et prouve aujourd'hui pour les
  moteurs.
- Valeurs pré-remplies par le pipeline (Opus 5.5, passage 1 ; parseurs de
  citation ; garde-fous ; consolidation). Importées par
  `experiments/densification-extraction/import-review-candidates.ts`.
- État des 88 champs au départ :

| État | Champs |
|---|---:|
| Prouvés | 59 |
| Candidat non vérifié | 14 |
| Manquants | 15 |

## Déroulé

1. Ouvrir http://localhost:3000/review/candidates (serveur `npm run dev` ;
   `PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1` est déjà dans `.env.local`).
2. Pour chaque fiche :
   - cliquer **« Commencer la revue »**, ce qui démarre le chronomètre ;
   - décider chaque champ : Valider, Retenir un candidat (avec la case de
     confirmation), Corriger (avec une citation copiée de la page), Inconnu
     ou Non applicable ;
   - cliquer **« Valider la fiche »** ou **« Rejeter la fiche »**, ce qui
     arrête le chronomètre.
3. On peut ouvrir la page source (lien en tête de fiche) quand la citation ne
   suffit pas. Ce temps compte : c'est le temps réel.

## Ce qui est mesuré

```bash
node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/pilot-report.ts --batch pilote-moteurs-2026-10
```

(`--env-file=.env.local` est nécessaire : sans lui, `DATABASE_URL` manque.)

- **Temps réel par fiche** (moyenne, médiane, maximum), comparé fiche par
  fiche à l'estimation de `review-semi-automatic-design-2026-10-04.md` §7 :
  30 s par fiche, 3 s par champ prouvé, 10 s par candidat, 2 s par champ
  manquant. Sur ce lot, l'estimation donne **~45 s** par fiche en moyenne.
- **Exactitude de la revue** : chaque décision est comparée à la vérité
  terrain écrite à la main avant tout appel modèle (`dataset.json`). Un
  écart vient soit de la revue, soit de ma vérité terrain : chaque écart sera
  relu.
- La répartition des décisions : validé, corrigé, inconnu, non applicable.

## Limites connues

- **Ce scénario ne couvre que les champs du pipeline.** Une fiche moteur
  complète compte 9 champs (entraxe, montage d'hélice, cellules, poids…) ;
  ceux-là ne sont pas dans le pilote.
- **Pas de lots, pas de raccourcis clavier** dans cette version. Le temps
  mesuré est donc celui de la revue unitaire.
- Après une erreur de correction, les champs saisis sont vidés.

## Résultats (2026-10-05)

22 fiches revues en ~22 min chronométrées (21 validées, 1 rejetée : Rush
Racing V2, 1 champ prouvé et 3 manquants).

- **Temps** : moyenne 60 s, médiane 37 s, max 265 s, contre 46 s estimées.
  Les trois fiches les plus longues (Axisflying 265 s, Specter 1404 186 s,
  F40 Pro V 185 s) font la moitié du temps total ; ce sont les seules où une
  correction a été refusée puis ressaisie (champs vidés après l'erreur).
- **Décisions** : 56 valeurs prouvées validées (56/56 conformes à la vérité
  terrain), 15 candidats retenus (14/15), 13 corrections (0/13). Aucun champ
  n'a fini en « Inconnu » (cliqué une fois, sur le Specter 1404, puis annulé
  pour une correction).
- **Les 13 corrections** ont toutes été enregistrées « non vérifiées » : aucune
  citation ne figure dans le texte enregistré (« xz », « diameter »,
  « 2306.8 »…). Valeurs plausibles, parfois lues sur la page en ligne
  traduite, mais non prouvées.

### Corrections appliquées après le pilote

`experiments/densification-extraction/pilot-corrections.ts` (simulation par
défaut, `--apply` pour écrire ; chaque réécriture est journalisée avec la
décision précédente, sans rouvrir la fiche, donc sans toucher au temps mesuré) :

- 12 champs passés en « Inconnu » : arbre de l'Aether, de l'EMAX, du Flywoo,
  des deux Hamo, des HGLRC MY 3115, Specter 1404, 2004 et 2806.5 et du V3115 ;
  stator (diamètre et hauteur) du F40 Pro V.
- Axisflying AF223 : hauteur du stator rétablie à 3.5 (valeur prouvée).

Accord avec la vérité terrain après corrections : 83/84 ; le dernier écart
(arbre du Mamba Toka) relève de la définition du champ.

Modèle de temps recalibré avec ces mesures : `review-semi-automatic-design-2026-10-04.md` §7.4.
